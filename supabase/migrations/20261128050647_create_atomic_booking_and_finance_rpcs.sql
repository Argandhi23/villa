-- =============================================================================
-- Migration 3: Atomic Booking, Payment, Availability, Reschedule, Blocked Dates
--              and Financial Reporting RPCs (Advisory Lock 72301 + Lazy Expiry)
-- Project: Villa Pondok Rummi
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Internal Helper: private.expire_stale_holds()
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.expire_stale_holds()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_expired_count integer;
BEGIN
  UPDATE public.bookings
  SET status = 'expired'
  WHERE status = 'awaiting_payment'
    AND hold_expires_at IS NOT NULL
    AND hold_expires_at <= now();

  GET DIAGNOSTICS v_expired_count = ROW_COUNT;
  RETURN v_expired_count;
END;
$$;
REVOKE ALL ON FUNCTION private.expire_stale_holds() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.expire_stale_holds() TO service_role;

-- -----------------------------------------------------------------------------
-- 2. Internal Helper: private.calculate_stay_pricing(...)
--    Mirrors src/lib/pricing.ts:
--    - Priority: special_rates > weekend_nights > weekday_price
--    - total_amount = subtotal_amount - discount_amount + extra_charge_amount
--    - dp_amount = ROUND((subtotal_amount - discount_amount) * dp_percentage / 100.0)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.calculate_stay_pricing(
  p_check_in date,
  p_check_out date,
  p_discount_amount bigint DEFAULT 0,
  p_extra_charge_amount bigint DEFAULT 0,
  p_dp_percentage_override smallint DEFAULT NULL
)
RETURNS TABLE (
  nights_count integer,
  price_breakdown jsonb,
  subtotal_amount bigint,
  discount_amount bigint,
  extra_charge_amount bigint,
  total_amount bigint,
  dp_percentage_snapshot smallint,
  dp_amount bigint
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_settings public.villa_settings%ROWTYPE;
  v_nights integer;
  v_breakdown jsonb;
  v_subtotal bigint;
  v_discount bigint := COALESCE(p_discount_amount, 0);
  v_extra bigint := COALESCE(p_extra_charge_amount, 0);
  v_dp_pct smallint;
  v_dp_amount bigint;
BEGIN
  IF p_check_in IS NULL OR p_check_out IS NULL OR p_check_out <= p_check_in THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Tanggal check-out harus setelah tanggal check-in.'
      USING ERRCODE = 'P0001';
  END IF;

  SELECT *
  INTO v_settings
  FROM public.villa_settings
  WHERE id = 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'INTERNAL_ERROR: Pengaturan villa belum tersedia.'
      USING ERRCODE = 'P0001';
  END IF;

  v_nights := (p_check_out - p_check_in);

  WITH nights AS (
    SELECT gs::date AS night_date
    FROM generate_series(p_check_in, p_check_out - 1, interval '1 day') AS gs
  ),
  resolved AS (
    SELECT
      n.night_date,
      CASE
        WHEN sr.rate_date IS NOT NULL THEN 'special'
        WHEN EXTRACT(DOW FROM n.night_date)::smallint = ANY(v_settings.weekend_nights) THEN 'weekend'
        ELSE 'weekday'
      END AS rate_type,
      CASE
        WHEN sr.rate_date IS NOT NULL THEN sr.label
        WHEN EXTRACT(DOW FROM n.night_date)::smallint = ANY(v_settings.weekend_nights) THEN 'Tarif Akhir Pekan'
        ELSE 'Tarif Hari Biasa'
      END AS label,
      CASE
        WHEN sr.rate_date IS NOT NULL THEN sr.nightly_price
        WHEN EXTRACT(DOW FROM n.night_date)::smallint = ANY(v_settings.weekend_nights) THEN v_settings.weekend_price
        ELSE v_settings.weekday_price
      END AS price
    FROM nights n
    LEFT JOIN public.special_rates sr
      ON sr.rate_date = n.night_date
  )
  SELECT
    COALESCE(
      jsonb_agg(
        jsonb_build_object(
          'date', to_char(r.night_date, 'YYYY-MM-DD'),
          'rate_type', r.rate_type,
          'label', r.label,
          'price', r.price
        )
        ORDER BY r.night_date ASC
      ),
      '[]'::jsonb
    ),
    COALESCE(SUM(r.price), 0)::bigint
  INTO v_breakdown, v_subtotal
  FROM resolved r;

  IF v_discount < 0 OR v_discount > v_subtotal THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Diskon tidak boleh negatif dan tidak boleh melebihi subtotal malam.'
      USING ERRCODE = 'P0001';
  END IF;

  IF v_extra < 0 THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Biaya tambahan tidak boleh bernilai negatif.'
      USING ERRCODE = 'P0001';
  END IF;

  v_dp_pct := COALESCE(p_dp_percentage_override, v_settings.dp_percentage);
  IF v_dp_pct < 10 OR v_dp_pct > 100 THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Persentase DP harus antara 10 hingga 100.'
      USING ERRCODE = 'P0001';
  END IF;

  v_dp_amount := ROUND(((v_subtotal - v_discount)::numeric * v_dp_pct::numeric) / 100.0)::bigint;

  RETURN QUERY
  SELECT
    v_nights,
    v_breakdown,
    v_subtotal,
    v_discount,
    v_extra,
    (v_subtotal - v_discount + v_extra)::bigint,
    v_dp_pct,
    v_dp_amount;
END;
$$;
REVOKE ALL ON FUNCTION private.calculate_stay_pricing(date, date, bigint, bigint, smallint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.calculate_stay_pricing(date, date, bigint, bigint, smallint) TO service_role;

-- -----------------------------------------------------------------------------
-- 3. Internal Helper: private.generate_booking_code(...) -> VPR-YYMM-XXXX
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.generate_booking_code(
  p_reference_time timestamptz DEFAULT now()
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_alphabet CONSTANT text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_prefix text;
  v_bytes bytea;
  v_suffix text;
  v_candidate text;
  v_attempt integer;
  v_i integer;
BEGIN
  v_prefix := 'VPR-' || to_char(p_reference_time AT TIME ZONE 'Asia/Jakarta', 'YYMM') || '-';

  FOR v_attempt IN 1..25 LOOP
    v_bytes := extensions.gen_random_bytes(4);
    v_suffix := '';
    FOR v_i IN 0..3 LOOP
      v_suffix := v_suffix || substr(v_alphabet, (get_byte(v_bytes, v_i) & 31) + 1, 1);
    END LOOP;

    v_candidate := v_prefix || v_suffix;

    IF NOT EXISTS (
      SELECT 1
      FROM public.bookings
      WHERE booking_code = v_candidate
    ) THEN
      RETURN v_candidate;
    END IF;
  END LOOP;

  RAISE EXCEPTION 'INTERNAL_ERROR: Gagal menghasilkan kode booking unik. Silakan coba lagi.'
    USING ERRCODE = 'P0001';
END;
$$;
REVOKE ALL ON FUNCTION private.generate_booking_code(timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.generate_booking_code(timestamptz) TO service_role;

-- -----------------------------------------------------------------------------
-- 4. Table-level Guard Trigger: blocked_dates cannot overlap active bookings
--    Acquires advisory lock 72301 & expires stale holds first.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.guard_blocked_dates_overlap()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_range daterange;
  v_conflict_code text;
BEGIN
  IF NEW.start_date IS NULL OR NEW.end_date IS NULL OR NEW.end_date <= NEW.start_date THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Tanggal akhir blokir harus setelah tanggal mulai.'
      USING ERRCODE = 'P0001';
  END IF;

  PERFORM pg_advisory_xact_lock(72301);
  PERFORM private.expire_stale_holds();

  v_range := daterange(NEW.start_date, NEW.end_date, '[)');

  SELECT b.booking_code
  INTO v_conflict_code
  FROM public.bookings b
  WHERE b.status IN ('awaiting_payment', 'awaiting_confirmation', 'confirmed')
    AND b.stay_range && v_range
  LIMIT 1;

  IF v_conflict_code IS NOT NULL THEN
    RAISE EXCEPTION 'DATE_CONFLICT: Rentang tanggal blokir bertabrakan dengan pemesanan aktif (%).', v_conflict_code
      USING ERRCODE = 'P0001';
  END IF;

  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION private.guard_blocked_dates_overlap() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER blocked_dates_no_booking_overlap_trg
  BEFORE INSERT OR UPDATE OF start_date, end_date ON public.blocked_dates
  FOR EACH ROW
  EXECUTE FUNCTION private.guard_blocked_dates_overlap();

-- -----------------------------------------------------------------------------
-- 5. Public RPC: public.get_public_availability(p_from, p_to)
--    - Clamps range to max 366 calendar days [p_from, p_from + 365]
--    - Lazily expires stale holds (acquiring lock 72301 only when stale holds exist)
--    - Zero PII returned (only unavailable_date and 'booked' | 'blocked')
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_public_availability(
  p_from date,
  p_to date
)
RETURNS TABLE (
  unavailable_date date,
  reason_type text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_from date;
  v_to date;
  v_window daterange;
BEGIN
  IF p_from IS NULL OR p_to IS NULL OR p_to < p_from THEN
    RETURN;
  END IF;

  v_from := p_from;
  v_to := LEAST(p_to, p_from + 365);
  v_window := daterange(v_from, v_to + 1, '[)');

  IF EXISTS (
    SELECT 1
    FROM public.bookings
    WHERE status = 'awaiting_payment'
      AND hold_expires_at IS NOT NULL
      AND hold_expires_at <= now()
  ) THEN
    PERFORM pg_advisory_xact_lock(72301);
    PERFORM private.expire_stale_holds();
  END IF;

  RETURN QUERY
  WITH booked_days AS (
    SELECT
      gs::date AS d,
      'booked'::text AS r_type,
      1 AS priority
    FROM public.bookings b
    CROSS JOIN LATERAL generate_series(
      GREATEST(v_from, lower(b.stay_range)),
      LEAST(v_to, upper(b.stay_range) - 1),
      interval '1 day'
    ) AS gs
    WHERE b.status IN ('awaiting_payment', 'awaiting_confirmation', 'confirmed')
      AND b.stay_range && v_window
  ),
  blocked_days AS (
    SELECT
      gs::date AS d,
      'blocked'::text AS r_type,
      2 AS priority
    FROM public.blocked_dates bd
    CROSS JOIN LATERAL generate_series(
      GREATEST(v_from, lower(bd.blocked_range)),
      LEAST(v_to, upper(bd.blocked_range) - 1),
      interval '1 day'
    ) AS gs
    WHERE bd.blocked_range && v_window
  ),
  combined AS (
    SELECT d, r_type, priority FROM booked_days
    UNION ALL
    SELECT d, r_type, priority FROM blocked_days
  )
  SELECT DISTINCT ON (c.d)
    c.d AS unavailable_date,
    c.r_type AS reason_type
  FROM combined c
  ORDER BY c.d ASC, c.priority ASC;
END;
$$;
REVOKE ALL ON FUNCTION public.get_public_availability(date, date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_availability(date, date) TO anon, authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 6. Server-Only RPC: public.create_guest_booking(...) [service_role ONLY]
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_guest_booking(
  p_check_in date,
  p_check_out date,
  p_guest_name text,
  p_guest_whatsapp text,
  p_guest_email text DEFAULT NULL,
  p_guest_count smallint DEFAULT 1,
  p_special_requests text DEFAULT NULL,
  p_requester_ip_hash text DEFAULT NULL
)
RETURNS TABLE (
  id uuid,
  booking_code text,
  customer_id uuid,
  check_in date,
  check_out date,
  nights_count integer,
  guest_count smallint,
  status public.booking_status,
  hold_expires_at timestamptz,
  price_breakdown jsonb,
  subtotal_amount bigint,
  discount_amount bigint,
  extra_charge_amount bigint,
  total_amount bigint,
  dp_percentage_snapshot smallint,
  dp_amount bigint,
  created_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_settings public.villa_settings%ROWTYPE;
  v_today date;
  v_guest_name text := btrim(COALESCE(p_guest_name, ''));
  v_guest_whatsapp text := btrim(COALESCE(p_guest_whatsapp, ''));
  v_guest_email text := NULLIF(btrim(COALESCE(p_guest_email, '')), '');
  v_special_requests text := NULLIF(btrim(COALESCE(p_special_requests, '')), '');
  v_ip_hash text := NULLIF(btrim(COALESCE(p_requester_ip_hash, '')), '');
  v_stay_range daterange;
  v_nights integer;
  v_recent_attempts integer;
  v_pricing record;
  v_customer_id uuid;
  v_booking_code text;
  v_hold_expires_at timestamptz;
  v_booking public.bookings%ROWTYPE;
BEGIN
  PERFORM pg_advisory_xact_lock(72301);
  PERFORM private.expire_stale_holds();

  SELECT *
  INTO v_settings
  FROM public.villa_settings
  WHERE public.villa_settings.id = 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'INTERNAL_ERROR: Pengaturan villa belum tersedia.'
      USING ERRCODE = 'P0001';
  END IF;

  v_today := (now() AT TIME ZONE v_settings.timezone)::date;

  -- Input & domain validation
  IF v_guest_name = '' THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Nama lengkap wajib diisi.'
      USING ERRCODE = 'P0001';
  END IF;

  IF v_guest_whatsapp !~ '^628[0-9]{7,12}$' THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Nomor WhatsApp tidak valid. Gunakan format Indonesia (628..., 10–15 digit).'
      USING ERRCODE = 'P0001';
  END IF;

  IF p_check_in IS NULL OR p_check_out IS NULL OR p_check_out <= p_check_in THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Tanggal check-out harus setelah tanggal check-in.'
      USING ERRCODE = 'P0001';
  END IF;

  IF p_check_in < v_today THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Tanggal check-in tidak boleh sebelum hari ini.'
      USING ERRCODE = 'P0001';
  END IF;

  v_nights := (p_check_out - p_check_in);
  IF v_nights > v_settings.max_nights_online THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Maksimal lama menginap per pemesanan online adalah % malam.', v_settings.max_nights_online
      USING ERRCODE = 'P0001';
  END IF;

  IF p_guest_count IS NULL OR p_guest_count < 1 OR p_guest_count > v_settings.max_guests THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Jumlah tamu harus antara 1 hingga % orang.', v_settings.max_guests
      USING ERRCODE = 'P0001';
  END IF;

  IF v_special_requests IS NOT NULL AND char_length(v_special_requests) > 500 THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Catatan permintaan khusus maksimal 500 karakter.'
      USING ERRCODE = 'P0001';
  END IF;

  -- Sliding-window rate limit (max 5 attempts / 15 minutes per IP hash)
  IF v_ip_hash IS NOT NULL THEN
    SELECT COUNT(*)::integer
    INTO v_recent_attempts
    FROM public.rate_limit_events
    WHERE action_key = 'create_guest_booking'
      AND actor_hash = v_ip_hash
      AND created_at > now() - interval '15 minutes';

    IF v_recent_attempts >= 5 THEN
      RAISE EXCEPTION 'RATE_LIMITED: Terlalu banyak percobaan pemesanan. Silakan coba lagi dalam 15 menit.'
        USING ERRCODE = 'P0001';
    END IF;
  END IF;

  -- Anti-inventory-locking: max 1 active awaiting_payment hold per WA & per IP hash
  IF EXISTS (
    SELECT 1
    FROM public.bookings b
    WHERE b.status = 'awaiting_payment'
      AND b.guest_whatsapp = v_guest_whatsapp
  ) THEN
    RAISE EXCEPTION 'ACTIVE_HOLD_EXISTS: Nomor WhatsApp ini masih memiliki pesanan yang menunggu pembayaran. Silakan selesaikan pembayaran pesanan sebelumnya terlebih dahulu.'
      USING ERRCODE = 'P0001';
  END IF;

  IF v_ip_hash IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.bookings b
    WHERE b.status = 'awaiting_payment'
      AND b.requester_ip_hash = v_ip_hash
  ) THEN
    RAISE EXCEPTION 'ACTIVE_HOLD_EXISTS: Masih ada pesanan yang menunggu pembayaran dari perangkat ini. Silakan selesaikan pembayaran terlebih dahulu.'
      USING ERRCODE = 'P0001';
  END IF;

  -- Availability checks (blocked_dates & active bookings; GiST enforces unconditionally)
  v_stay_range := daterange(p_check_in, p_check_out, '[)');

  IF EXISTS (
    SELECT 1
    FROM public.blocked_dates bd
    WHERE bd.blocked_range && v_stay_range
  ) THEN
    RAISE EXCEPTION 'DATE_CONFLICT: Maaf, sebagian tanggal yang Anda pilih sedang tidak tersedia untuk dipesan.'
      USING ERRCODE = 'P0001';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.bookings b
    WHERE b.status IN ('awaiting_payment', 'awaiting_confirmation', 'confirmed')
      AND b.stay_range && v_stay_range
  ) THEN
    RAISE EXCEPTION 'DATE_CONFLICT: Maaf, tanggal yang Anda pilih baru saja dipesan tamu lain. Silakan pilih tanggal lain.'
      USING ERRCODE = 'P0001';
  END IF;

  -- Calculate authoritative DB pricing
  SELECT *
  INTO v_pricing
  FROM private.calculate_stay_pricing(p_check_in, p_check_out, 0, 0, NULL);

  -- Upsert customer profile
  INSERT INTO public.customers (full_name, whatsapp_number, email)
  VALUES (v_guest_name, v_guest_whatsapp, v_guest_email)
  ON CONFLICT (whatsapp_number) DO UPDATE
  SET
    full_name = EXCLUDED.full_name,
    email = COALESCE(EXCLUDED.email, public.customers.email)
  RETURNING public.customers.id INTO v_customer_id;

  v_booking_code := private.generate_booking_code(now());
  v_hold_expires_at := now() + make_interval(hours => v_settings.hold_hours);

  INSERT INTO public.bookings (
    booking_code,
    customer_id,
    guest_name,
    guest_whatsapp,
    guest_email,
    check_in,
    check_out,
    nights_count,
    guest_count,
    special_requests,
    status,
    source,
    hold_expires_at,
    requester_ip_hash,
    price_breakdown,
    subtotal_amount,
    discount_amount,
    extra_charge_amount,
    dp_percentage_snapshot,
    dp_amount
  )
  VALUES (
    v_booking_code,
    v_customer_id,
    v_guest_name,
    v_guest_whatsapp,
    v_guest_email,
    p_check_in,
    p_check_out,
    v_pricing.nights_count,
    p_guest_count,
    v_special_requests,
    'awaiting_payment',
    'website',
    v_hold_expires_at,
    v_ip_hash,
    v_pricing.price_breakdown,
    v_pricing.subtotal_amount,
    0,
    0,
    v_pricing.dp_percentage_snapshot,
    v_pricing.dp_amount
  )
  RETURNING * INTO v_booking;

  IF v_ip_hash IS NOT NULL THEN
    INSERT INTO public.rate_limit_events (action_key, actor_hash)
    VALUES ('create_guest_booking', v_ip_hash);
  END IF;

  RETURN QUERY
  SELECT
    v_booking.id,
    v_booking.booking_code,
    v_booking.customer_id,
    v_booking.check_in,
    v_booking.check_out,
    v_booking.nights_count,
    v_booking.guest_count,
    v_booking.status,
    v_booking.hold_expires_at,
    v_booking.price_breakdown,
    v_booking.subtotal_amount,
    v_booking.discount_amount,
    v_booking.extra_charge_amount,
    v_booking.total_amount,
    v_booking.dp_percentage_snapshot,
    v_booking.dp_amount,
    v_booking.created_at;
END;
$$;
REVOKE ALL ON FUNCTION public.create_guest_booking(date, date, text, text, text, smallint, text, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_guest_booking(date, date, text, text, text, smallint, text, text)
  TO service_role;

-- -----------------------------------------------------------------------------
-- 7. Server-Only RPC: public.record_guest_payment_proof(...) [service_role ONLY]
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.record_guest_payment_proof(
  p_booking_code text,
  p_guest_whatsapp text,
  p_payment_type public.payment_type,
  p_amount bigint,
  p_proof_path text,
  p_payment_method text DEFAULT 'Transfer Bank',
  p_sender_note text DEFAULT NULL,
  p_requester_ip_hash text DEFAULT NULL
)
RETURNS TABLE (
  payment_id uuid,
  booking_id uuid,
  booking_code text,
  booking_status public.booking_status,
  hold_expires_at timestamptz,
  payment_status public.payment_status,
  amount bigint,
  proof_path text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_code text := UPPER(btrim(COALESCE(p_booking_code, '')));
  v_whatsapp text := btrim(COALESCE(p_guest_whatsapp, ''));
  v_proof_path text := btrim(COALESCE(p_proof_path, ''));
  v_method text := COALESCE(NULLIF(btrim(COALESCE(p_payment_method, '')), ''), 'Transfer Bank');
  v_sender_note text := NULLIF(btrim(COALESCE(p_sender_note, '')), '');
  v_ip_hash text := NULLIF(btrim(COALESCE(p_requester_ip_hash, '')), '');
  v_timezone text;
  v_recent_uploads integer;
  v_booking public.bookings%ROWTYPE;
  v_proof_count integer;
  v_net_paid bigint;
  v_remaining bigint;
  v_payment public.payments%ROWTYPE;
BEGIN
  PERFORM pg_advisory_xact_lock(72301);
  PERFORM private.expire_stale_holds();

  IF p_payment_type NOT IN ('dp', 'pelunasan') THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Jenis pembayaran yang diizinkan untuk tamu hanya DP atau Pelunasan.'
      USING ERRCODE = 'P0001';
  END IF;

  IF p_amount IS NULL OR p_amount <= 0 THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Nominal transfer harus lebih dari Rp 0.'
      USING ERRCODE = 'P0001';
  END IF;

  IF v_proof_path = '' THEN
    RAISE EXCEPTION 'UPLOAD_ERROR: Path file bukti transfer wajib diisi.'
      USING ERRCODE = 'P0001';
  END IF;

  IF v_whatsapp !~ '^628[0-9]{7,12}$' OR v_code = '' THEN
    RAISE EXCEPTION 'NOT_FOUND: Pesanan tidak ditemukan. Periksa kembali Kode Booking dan Nomor WhatsApp Anda.'
      USING ERRCODE = 'P0001';
  END IF;

  IF v_ip_hash IS NOT NULL THEN
    SELECT COUNT(*)::integer
    INTO v_recent_uploads
    FROM public.rate_limit_events
    WHERE action_key = 'upload_payment_proof'
      AND actor_hash = v_ip_hash
      AND created_at > now() - interval '15 minutes';

    IF v_recent_uploads >= 5 THEN
      RAISE EXCEPTION 'RATE_LIMITED: Terlalu banyak percobaan unggah bukti. Silakan coba lagi dalam 15 menit.'
        USING ERRCODE = 'P0001';
    END IF;
  END IF;

  SELECT *
  INTO v_booking
  FROM public.bookings b
  WHERE b.booking_code = v_code
    AND b.guest_whatsapp = v_whatsapp
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Pesanan tidak ditemukan. Periksa kembali Kode Booking dan Nomor WhatsApp Anda.'
      USING ERRCODE = 'P0001';
  END IF;

  IF v_booking.status NOT IN ('awaiting_payment', 'awaiting_confirmation', 'confirmed') THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Pesanan ini sudah tidak dapat menerima unggahan bukti pembayaran (status saat ini: %).', v_booking.status
      USING ERRCODE = 'P0001';
  END IF;

  SELECT COALESCE(
    SUM(CASE WHEN p.payment_type = 'refund' THEN -p.amount ELSE p.amount END),
    0
  )::bigint
  INTO v_net_paid
  FROM public.payments p
  WHERE p.booking_id = v_booking.id
    AND p.status = 'verified';

  v_remaining := GREATEST(0, v_booking.total_amount - v_net_paid);
  IF v_booking.status = 'confirmed' AND v_remaining <= 0 THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Tagihan pesanan ini sudah lunas.'
      USING ERRCODE = 'P0001';
  END IF;

  SELECT COUNT(*)::integer
  INTO v_proof_count
  FROM public.payments p
  WHERE p.booking_id = v_booking.id
    AND p.proof_path IS NOT NULL;

  IF v_proof_count >= 5 THEN
    RAISE EXCEPTION 'UPLOAD_ERROR: Batas maksimal 5 unggahan bukti pembayaran untuk pesanan ini telah tercapai. Silakan hubungi pengelola via WhatsApp.'
      USING ERRCODE = 'P0001';
  END IF;

  SELECT COALESCE(vs.timezone, 'Asia/Jakarta')
  INTO v_timezone
  FROM public.villa_settings vs
  WHERE vs.id = 1;

  INSERT INTO public.payments (
    booking_id,
    payment_type,
    status,
    amount,
    payment_method,
    payment_date,
    proof_path,
    sender_note
  )
  VALUES (
    v_booking.id,
    p_payment_type,
    'pending_verification',
    p_amount,
    v_method,
    (now() AT TIME ZONE COALESCE(v_timezone, 'Asia/Jakarta'))::date,
    v_proof_path,
    v_sender_note
  )
  RETURNING * INTO v_payment;

  IF v_booking.status = 'awaiting_payment' THEN
    UPDATE public.bookings
    SET
      status = 'awaiting_confirmation',
      hold_expires_at = NULL
    WHERE id = v_booking.id
    RETURNING * INTO v_booking;
  END IF;

  IF v_ip_hash IS NOT NULL THEN
    INSERT INTO public.rate_limit_events (action_key, actor_hash)
    VALUES ('upload_payment_proof', v_ip_hash);
  END IF;

  RETURN QUERY
  SELECT
    v_payment.id,
    v_booking.id,
    v_booking.booking_code,
    v_booking.status,
    v_booking.hold_expires_at,
    v_payment.status,
    v_payment.amount,
    v_payment.proof_path;
END;
$$;
REVOKE ALL ON FUNCTION public.record_guest_payment_proof(text, text, public.payment_type, bigint, text, text, text, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_guest_payment_proof(text, text, public.payment_type, bigint, text, text, text, text)
  TO service_role;

-- -----------------------------------------------------------------------------
-- 8. Admin RPC: public.create_admin_booking(...)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_admin_booking(
  p_check_in date,
  p_check_out date,
  p_guest_name text,
  p_guest_whatsapp text,
  p_guest_email text DEFAULT NULL,
  p_guest_count smallint DEFAULT 1,
  p_special_requests text DEFAULT NULL,
  p_discount_amount bigint DEFAULT 0,
  p_discount_reason text DEFAULT NULL,
  p_extra_charge_amount bigint DEFAULT 0,
  p_extra_charge_note text DEFAULT NULL,
  p_initial_status public.booking_status DEFAULT 'awaiting_payment',
  p_admin_notes text DEFAULT NULL,
  p_initial_payment_amount bigint DEFAULT NULL,
  p_initial_payment_type public.payment_type DEFAULT 'dp',
  p_initial_payment_method text DEFAULT 'Transfer Bank',
  p_initial_payment_date date DEFAULT NULL
)
RETURNS TABLE (
  id uuid,
  booking_code text,
  customer_id uuid,
  check_in date,
  check_out date,
  nights_count integer,
  status public.booking_status,
  hold_expires_at timestamptz,
  subtotal_amount bigint,
  discount_amount bigint,
  extra_charge_amount bigint,
  total_amount bigint,
  dp_percentage_snapshot smallint,
  dp_amount bigint,
  initial_payment_id uuid
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_settings public.villa_settings%ROWTYPE;
  v_guest_name text := btrim(COALESCE(p_guest_name, ''));
  v_guest_whatsapp text := btrim(COALESCE(p_guest_whatsapp, ''));
  v_guest_email text := NULLIF(btrim(COALESCE(p_guest_email, '')), '');
  v_special_requests text := NULLIF(btrim(COALESCE(p_special_requests, '')), '');
  v_discount_reason text := NULLIF(btrim(COALESCE(p_discount_reason, '')), '');
  v_extra_charge_note text := NULLIF(btrim(COALESCE(p_extra_charge_note, '')), '');
  v_admin_notes text := NULLIF(btrim(COALESCE(p_admin_notes, '')), '');
  v_stay_range daterange;
  v_pricing record;
  v_customer_id uuid;
  v_booking_code text;
  v_final_status public.booking_status := COALESCE(p_initial_status, 'awaiting_payment');
  v_hold_expires_at timestamptz;
  v_confirmed_at timestamptz;
  v_booking public.bookings%ROWTYPE;
  v_payment_id uuid := NULL;
BEGIN
  IF NOT private.is_admin() THEN
    RAISE EXCEPTION 'UNAUTHORIZED: Akses ditolak. Hanya pengelola yang diizinkan.'
      USING ERRCODE = '42501';
  END IF;

  PERFORM pg_advisory_xact_lock(72301);
  PERFORM private.expire_stale_holds();

  SELECT *
  INTO v_settings
  FROM public.villa_settings
  WHERE public.villa_settings.id = 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'INTERNAL_ERROR: Pengaturan villa belum tersedia.'
      USING ERRCODE = 'P0001';
  END IF;

  IF v_guest_name = '' THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Nama lengkap tamu wajib diisi.'
      USING ERRCODE = 'P0001';
  END IF;

  IF v_guest_whatsapp !~ '^628[0-9]{7,12}$' THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Nomor WhatsApp tidak valid (format 628..., 10–15 digit).'
      USING ERRCODE = 'P0001';
  END IF;

  IF p_check_in IS NULL OR p_check_out IS NULL OR p_check_out <= p_check_in THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Tanggal check-out harus setelah tanggal check-in.'
      USING ERRCODE = 'P0001';
  END IF;

  IF p_guest_count IS NULL OR p_guest_count < 1 OR p_guest_count > v_settings.max_guests THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Jumlah tamu harus antara 1 hingga % orang.', v_settings.max_guests
      USING ERRCODE = 'P0001';
  END IF;

  IF v_final_status NOT IN ('awaiting_payment', 'confirmed') THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Status awal booking manual hanya boleh awaiting_payment atau confirmed.'
      USING ERRCODE = 'P0001';
  END IF;

  IF p_initial_payment_amount IS NOT NULL AND p_initial_payment_amount < 0 THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Nominal pembayaran awal tidak boleh negatif.'
      USING ERRCODE = 'P0001';
  END IF;

  IF COALESCE(p_initial_payment_amount, 0) > 0
     AND p_initial_payment_type NOT IN ('dp', 'pelunasan', 'tambahan') THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Jenis pembayaran awal harus dp, pelunasan, atau tambahan.'
      USING ERRCODE = 'P0001';
  END IF;

  v_stay_range := daterange(p_check_in, p_check_out, '[)');

  IF EXISTS (
    SELECT 1
    FROM public.blocked_dates bd
    WHERE bd.blocked_range && v_stay_range
  ) THEN
    RAISE EXCEPTION 'DATE_CONFLICT: Rentang tanggal bertabrakan dengan jadwal blokir villa.'
      USING ERRCODE = 'P0001';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.bookings b
    WHERE b.status IN ('awaiting_payment', 'awaiting_confirmation', 'confirmed')
      AND b.stay_range && v_stay_range
  ) THEN
    RAISE EXCEPTION 'DATE_CONFLICT: Rentang tanggal bertabrakan dengan pemesanan aktif lain.'
      USING ERRCODE = 'P0001';
  END IF;

  SELECT *
  INTO v_pricing
  FROM private.calculate_stay_pricing(
    p_check_in,
    p_check_out,
    COALESCE(p_discount_amount, 0),
    COALESCE(p_extra_charge_amount, 0),
    NULL
  );

  -- Auto-confirm if verified initial payment meets or exceeds dp_amount
  IF COALESCE(p_initial_payment_amount, 0) >= v_pricing.dp_amount AND COALESCE(p_initial_payment_amount, 0) > 0 THEN
    v_final_status := 'confirmed';
  END IF;

  IF v_final_status = 'awaiting_payment' THEN
    v_hold_expires_at := now() + make_interval(hours => v_settings.hold_hours);
    v_confirmed_at := NULL;
  ELSE
    v_hold_expires_at := NULL;
    v_confirmed_at := now();
  END IF;

  INSERT INTO public.customers (full_name, whatsapp_number, email)
  VALUES (v_guest_name, v_guest_whatsapp, v_guest_email)
  ON CONFLICT (whatsapp_number) DO UPDATE
  SET
    full_name = EXCLUDED.full_name,
    email = COALESCE(EXCLUDED.email, public.customers.email)
  RETURNING public.customers.id INTO v_customer_id;

  v_booking_code := private.generate_booking_code(now());

  INSERT INTO public.bookings (
    booking_code,
    customer_id,
    guest_name,
    guest_whatsapp,
    guest_email,
    check_in,
    check_out,
    nights_count,
    guest_count,
    special_requests,
    status,
    source,
    hold_expires_at,
    price_breakdown,
    subtotal_amount,
    discount_amount,
    discount_reason,
    extra_charge_amount,
    extra_charge_note,
    dp_percentage_snapshot,
    dp_amount,
    admin_notes,
    confirmed_at
  )
  VALUES (
    v_booking_code,
    v_customer_id,
    v_guest_name,
    v_guest_whatsapp,
    v_guest_email,
    p_check_in,
    p_check_out,
    v_pricing.nights_count,
    p_guest_count,
    v_special_requests,
    v_final_status,
    'admin_manual',
    v_hold_expires_at,
    v_pricing.price_breakdown,
    v_pricing.subtotal_amount,
    v_pricing.discount_amount,
    v_discount_reason,
    v_pricing.extra_charge_amount,
    v_extra_charge_note,
    v_pricing.dp_percentage_snapshot,
    v_pricing.dp_amount,
    v_admin_notes,
    v_confirmed_at
  )
  RETURNING * INTO v_booking;

  IF COALESCE(p_initial_payment_amount, 0) > 0 THEN
    INSERT INTO public.payments (
      booking_id,
      payment_type,
      status,
      amount,
      payment_method,
      payment_date,
      admin_notes,
      verified_by,
      verified_at
    )
    VALUES (
      v_booking.id,
      COALESCE(p_initial_payment_type, 'dp'),
      'verified',
      p_initial_payment_amount,
      COALESCE(NULLIF(btrim(COALESCE(p_initial_payment_method, '')), ''), 'Transfer Bank'),
      COALESCE(p_initial_payment_date, (now() AT TIME ZONE v_settings.timezone)::date),
      'Dicatat langsung saat pembuatan booking manual',
      (SELECT auth.uid()),
      now()
    )
    RETURNING public.payments.id INTO v_payment_id;
  END IF;

  RETURN QUERY
  SELECT
    v_booking.id,
    v_booking.booking_code,
    v_booking.customer_id,
    v_booking.check_in,
    v_booking.check_out,
    v_booking.nights_count,
    v_booking.status,
    v_booking.hold_expires_at,
    v_booking.subtotal_amount,
    v_booking.discount_amount,
    v_booking.extra_charge_amount,
    v_booking.total_amount,
    v_booking.dp_percentage_snapshot,
    v_booking.dp_amount,
    v_payment_id;
END;
$$;
REVOKE ALL ON FUNCTION public.create_admin_booking(
  date, date, text, text, text, smallint, text,
  bigint, text, bigint, text, public.booking_status, text,
  bigint, public.payment_type, text, date
) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.create_admin_booking(
  date, date, text, text, text, smallint, text,
  bigint, text, bigint, text, public.booking_status, text,
  bigint, public.payment_type, text, date
) TO authenticated;

-- -----------------------------------------------------------------------------
-- 9. Admin RPC: public.reschedule_booking(...)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.reschedule_booking(
  p_booking_id uuid,
  p_new_check_in date,
  p_new_check_out date,
  p_recalculate_price boolean DEFAULT true,
  p_reason text DEFAULT NULL
)
RETURNS TABLE (
  booking_id uuid,
  booking_code text,
  check_in date,
  check_out date,
  nights_count integer,
  subtotal_amount bigint,
  discount_amount bigint,
  extra_charge_amount bigint,
  total_amount bigint,
  dp_amount bigint,
  net_paid_amount bigint,
  remaining_amount bigint,
  overpaid_amount bigint
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_booking public.bookings%ROWTYPE;
  v_updated public.bookings%ROWTYPE;
  v_new_range daterange;
  v_new_nights integer;
  v_pricing record;
  v_note_entry text;
  v_new_admin_notes text;
  v_net_paid bigint;
  v_remaining bigint;
  v_overpaid bigint;
BEGIN
  IF NOT private.is_admin() THEN
    RAISE EXCEPTION 'UNAUTHORIZED: Akses ditolak. Hanya pengelola yang diizinkan.'
      USING ERRCODE = '42501';
  END IF;

  PERFORM pg_advisory_xact_lock(72301);
  PERFORM private.expire_stale_holds();

  IF p_new_check_in IS NULL OR p_new_check_out IS NULL OR p_new_check_out <= p_new_check_in THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Tanggal check-out baru harus setelah tanggal check-in baru.'
      USING ERRCODE = 'P0001';
  END IF;

  SELECT *
  INTO v_booking
  FROM public.bookings b
  WHERE b.id = p_booking_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Pemesanan tidak ditemukan.'
      USING ERRCODE = 'P0001';
  END IF;

  IF v_booking.status NOT IN ('awaiting_payment', 'awaiting_confirmation', 'confirmed') THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Hanya pemesanan aktif yang dapat dijadwalkan ulang.'
      USING ERRCODE = 'P0001';
  END IF;

  v_new_range := daterange(p_new_check_in, p_new_check_out, '[)');
  v_new_nights := (p_new_check_out - p_new_check_in);

  IF EXISTS (
    SELECT 1
    FROM public.blocked_dates bd
    WHERE bd.blocked_range && v_new_range
  ) THEN
    RAISE EXCEPTION 'DATE_CONFLICT: Jadwal baru bertabrakan dengan tanggal yang diblokir pengelola.'
      USING ERRCODE = 'P0001';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.bookings b
    WHERE b.id <> p_booking_id
      AND b.status IN ('awaiting_payment', 'awaiting_confirmation', 'confirmed')
      AND b.stay_range && v_new_range
  ) THEN
    RAISE EXCEPTION 'DATE_CONFLICT: Jadwal baru bertabrakan dengan pemesanan aktif lain.'
      USING ERRCODE = 'P0001';
  END IF;

  v_note_entry := format(
    '[Reschedule %s WIB: %s s.d. %s -> %s s.d. %s%s]',
    to_char(now() AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD HH24:MI'),
    v_booking.check_in,
    v_booking.check_out,
    p_new_check_in,
    p_new_check_out,
    CASE
      WHEN NULLIF(btrim(COALESCE(p_reason, '')), '') IS NOT NULL
        THEN ' — ' || btrim(p_reason)
      ELSE ''
    END
  );

  v_new_admin_notes := CASE
    WHEN NULLIF(btrim(COALESCE(v_booking.admin_notes, '')), '') IS NULL THEN v_note_entry
    ELSE v_booking.admin_notes || E'\n' || v_note_entry
  END;

  IF COALESCE(p_recalculate_price, true) THEN
    SELECT *
    INTO v_pricing
    FROM private.calculate_stay_pricing(
      p_new_check_in,
      p_new_check_out,
      0,
      v_booking.extra_charge_amount,
      v_booking.dp_percentage_snapshot
    );

    IF v_booking.discount_amount > v_pricing.subtotal_amount THEN
      RAISE EXCEPTION 'VALIDATION_ERROR: Diskon saat ini (Rp %) melebihi subtotal jadwal baru (Rp %). Sesuaikan diskon terlebih dahulu sebelum menjadwalkan ulang.',
        v_booking.discount_amount, v_pricing.subtotal_amount
        USING ERRCODE = 'P0001';
    END IF;

    UPDATE public.bookings
    SET
      check_in = p_new_check_in,
      check_out = p_new_check_out,
      nights_count = v_new_nights,
      price_breakdown = v_pricing.price_breakdown,
      subtotal_amount = v_pricing.subtotal_amount,
      dp_amount = ROUND(((v_pricing.subtotal_amount - v_booking.discount_amount)::numeric * v_booking.dp_percentage_snapshot::numeric) / 100.0)::bigint,
      admin_notes = v_new_admin_notes
    WHERE id = p_booking_id
    RETURNING * INTO v_updated;
  ELSE
    UPDATE public.bookings
    SET
      check_in = p_new_check_in,
      check_out = p_new_check_out,
      nights_count = v_new_nights,
      admin_notes = v_new_admin_notes
    WHERE id = p_booking_id
    RETURNING * INTO v_updated;
  END IF;

  SELECT COALESCE(
    SUM(CASE WHEN p.payment_type = 'refund' THEN -p.amount ELSE p.amount END),
    0
  )::bigint
  INTO v_net_paid
  FROM public.payments p
  WHERE p.booking_id = p_booking_id
    AND p.status = 'verified';

  v_remaining := GREATEST(0, v_updated.total_amount - v_net_paid);
  v_overpaid := GREATEST(0, v_net_paid - v_updated.total_amount);

  RETURN QUERY
  SELECT
    v_updated.id,
    v_updated.booking_code,
    v_updated.check_in,
    v_updated.check_out,
    v_updated.nights_count,
    v_updated.subtotal_amount,
    v_updated.discount_amount,
    v_updated.extra_charge_amount,
    v_updated.total_amount,
    v_updated.dp_amount,
    v_net_paid,
    v_remaining,
    v_overpaid;
END;
$$;
REVOKE ALL ON FUNCTION public.reschedule_booking(uuid, date, date, boolean, text)
  FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.reschedule_booking(uuid, date, date, boolean, text)
  TO authenticated;

-- -----------------------------------------------------------------------------
-- 10. Admin RPC: public.verify_payment(...)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.verify_payment(
  p_payment_id uuid,
  p_verified_amount bigint DEFAULT NULL,
  p_payment_method text DEFAULT NULL,
  p_admin_notes text DEFAULT NULL
)
RETURNS TABLE (
  payment_id uuid,
  payment_status public.payment_status,
  verified_amount bigint,
  booking_id uuid,
  booking_status public.booking_status,
  net_paid_amount bigint,
  remaining_amount bigint,
  overpaid_amount bigint
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_payment public.payments%ROWTYPE;
  v_booking public.bookings%ROWTYPE;
  v_final_amount bigint;
  v_final_method text;
  v_net_paid bigint;
  v_remaining bigint;
  v_overpaid bigint;
BEGIN
  IF NOT private.is_admin() THEN
    RAISE EXCEPTION 'UNAUTHORIZED: Akses ditolak. Hanya pengelola yang diizinkan.'
      USING ERRCODE = '42501';
  END IF;

  PERFORM pg_advisory_xact_lock(72301);
  PERFORM private.expire_stale_holds();

  SELECT *
  INTO v_payment
  FROM public.payments p
  WHERE p.id = p_payment_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Data pembayaran tidak ditemukan.'
      USING ERRCODE = 'P0001';
  END IF;

  IF v_payment.status <> 'pending_verification' THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Pembayaran ini sudah diproses sebelumnya (status: %).', v_payment.status
      USING ERRCODE = 'P0001';
  END IF;

  SELECT *
  INTO v_booking
  FROM public.bookings b
  WHERE b.id = v_payment.booking_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Pemesanan terkait pembayaran tidak ditemukan.'
      USING ERRCODE = 'P0001';
  END IF;

  IF v_booking.status IN ('cancelled', 'expired') THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Tidak dapat memverifikasi bukti pembayaran pada pesanan yang dibatalkan atau kedaluwarsa.'
      USING ERRCODE = 'P0001';
  END IF;

  v_final_amount := COALESCE(p_verified_amount, v_payment.amount);
  IF v_final_amount <= 0 THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Nominal pembayaran terverifikasi harus lebih dari Rp 0.'
      USING ERRCODE = 'P0001';
  END IF;

  v_final_method := COALESCE(NULLIF(btrim(COALESCE(p_payment_method, '')), ''), v_payment.payment_method);

  UPDATE public.payments
  SET
    status = 'verified',
    amount = v_final_amount,
    payment_method = v_final_method,
    admin_notes = COALESCE(NULLIF(btrim(COALESCE(p_admin_notes, '')), ''), admin_notes),
    verified_by = (SELECT auth.uid()),
    verified_at = now()
  WHERE id = p_payment_id
  RETURNING * INTO v_payment;

  SELECT COALESCE(
    SUM(CASE WHEN p.payment_type = 'refund' THEN -p.amount ELSE p.amount END),
    0
  )::bigint
  INTO v_net_paid
  FROM public.payments p
  WHERE p.booking_id = v_booking.id
    AND p.status = 'verified';

  IF v_booking.status IN ('awaiting_payment', 'awaiting_confirmation')
     AND v_net_paid >= v_booking.dp_amount THEN
    UPDATE public.bookings
    SET
      status = 'confirmed',
      confirmed_at = COALESCE(confirmed_at, now()),
      hold_expires_at = NULL
    WHERE id = v_booking.id
    RETURNING * INTO v_booking;
  END IF;

  v_remaining := GREATEST(0, v_booking.total_amount - v_net_paid);
  v_overpaid := GREATEST(0, v_net_paid - v_booking.total_amount);

  RETURN QUERY
  SELECT
    v_payment.id,
    v_payment.status,
    v_payment.amount,
    v_booking.id,
    v_booking.status,
    v_net_paid,
    v_remaining,
    v_overpaid;
END;
$$;
REVOKE ALL ON FUNCTION public.verify_payment(uuid, bigint, text, text)
  FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.verify_payment(uuid, bigint, text, text)
  TO authenticated;

-- -----------------------------------------------------------------------------
-- 11. Admin RPC: public.reject_payment(...)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.reject_payment(
  p_payment_id uuid,
  p_rejection_reason text
)
RETURNS TABLE (
  payment_id uuid,
  payment_status public.payment_status,
  booking_id uuid,
  booking_status public.booking_status,
  hold_expires_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_reason text := NULLIF(btrim(COALESCE(p_rejection_reason, '')), '');
  v_payment public.payments%ROWTYPE;
  v_booking public.bookings%ROWTYPE;
  v_hold_hours smallint;
  v_has_other_pending boolean;
BEGIN
  IF NOT private.is_admin() THEN
    RAISE EXCEPTION 'UNAUTHORIZED: Akses ditolak. Hanya pengelola yang diizinkan.'
      USING ERRCODE = '42501';
  END IF;

  IF v_reason IS NULL THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Alasan penolakan bukti pembayaran wajib diisi.'
      USING ERRCODE = 'P0001';
  END IF;

  PERFORM pg_advisory_xact_lock(72301);
  PERFORM private.expire_stale_holds();

  SELECT *
  INTO v_payment
  FROM public.payments p
  WHERE p.id = p_payment_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Data pembayaran tidak ditemukan.'
      USING ERRCODE = 'P0001';
  END IF;

  IF v_payment.status <> 'pending_verification' THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Pembayaran ini sudah diproses sebelumnya (status: %).', v_payment.status
      USING ERRCODE = 'P0001';
  END IF;

  SELECT *
  INTO v_booking
  FROM public.bookings b
  WHERE b.id = v_payment.booking_id
  FOR UPDATE;

  UPDATE public.payments
  SET
    status = 'rejected',
    rejection_reason = v_reason,
    verified_by = (SELECT auth.uid()),
    verified_at = now()
  WHERE id = p_payment_id
  RETURNING * INTO v_payment;

  IF v_booking.status = 'awaiting_confirmation' THEN
    SELECT EXISTS (
      SELECT 1
      FROM public.payments p
      WHERE p.booking_id = v_booking.id
        AND p.status = 'pending_verification'
    )
    INTO v_has_other_pending;

    IF NOT v_has_other_pending THEN
      SELECT COALESCE(vs.hold_hours, 24)
      INTO v_hold_hours
      FROM public.villa_settings vs
      WHERE vs.id = 1;

      UPDATE public.bookings
      SET
        status = 'awaiting_payment',
        hold_expires_at = now() + make_interval(hours => COALESCE(v_hold_hours, 24))
      WHERE id = v_booking.id
      RETURNING * INTO v_booking;
    END IF;
  END IF;

  RETURN QUERY
  SELECT
    v_payment.id,
    v_payment.status,
    v_booking.id,
    v_booking.status,
    v_booking.hold_expires_at;
END;
$$;
REVOKE ALL ON FUNCTION public.reject_payment(uuid, text)
  FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.reject_payment(uuid, text)
  TO authenticated;

-- -----------------------------------------------------------------------------
-- 12. Admin RPC: public.get_financial_report(p_start, p_end)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_financial_report(
  p_start date,
  p_end date
)
RETURNS TABLE (
  period_start date,
  period_end date,
  total_period_nights integer,
  verified_inflow bigint,
  verified_refund bigint,
  verified_cash_received bigint,
  booking_count integer,
  gross_booking_value bigint,
  occupied_nights integer,
  occupancy_rate numeric(5,2),
  outstanding_balance bigint
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_period_range daterange;
  v_total_period_nights integer;
  v_verified_inflow bigint;
  v_verified_refund bigint;
  v_booking_count integer;
  v_gross_booking_value bigint;
  v_occupied_nights integer;
  v_occupancy_rate numeric(5,2);
  v_outstanding_balance bigint;
BEGIN
  IF NOT private.is_admin() THEN
    RAISE EXCEPTION 'UNAUTHORIZED: Akses ditolak. Hanya pengelola yang diizinkan.'
      USING ERRCODE = '42501';
  END IF;

  IF p_start IS NULL OR p_end IS NULL OR p_end < p_start THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Rentang tanggal laporan tidak valid.'
      USING ERRCODE = 'P0001';
  END IF;

  v_period_range := daterange(p_start, p_end + 1, '[)');
  v_total_period_nights := (p_end - p_start) + 1;

  -- 1. Cash basis (by payment_date in [p_start, p_end], verified payments only)
  SELECT
    COALESCE(SUM(p.amount) FILTER (WHERE p.payment_type <> 'refund'), 0)::bigint,
    COALESCE(SUM(p.amount) FILTER (WHERE p.payment_type = 'refund'), 0)::bigint
  INTO v_verified_inflow, v_verified_refund
  FROM public.payments p
  WHERE p.status = 'verified'
    AND p.payment_date BETWEEN p_start AND p_end;

  -- 2. Gross booking count & value (confirmed + completed by check_in in [p_start, p_end])
  SELECT
    COUNT(*)::integer,
    COALESCE(SUM(b.total_amount), 0)::bigint
  INTO v_booking_count, v_gross_booking_value
  FROM public.bookings b
  WHERE b.status IN ('confirmed', 'completed')
    AND b.check_in BETWEEN p_start AND p_end;

  -- 3. Exact intersected occupied nights (confirmed + completed intersecting [p_start, p_end])
  SELECT COUNT(DISTINCT gs::date)::integer
  INTO v_occupied_nights
  FROM public.bookings b
  CROSS JOIN LATERAL generate_series(
    lower(b.stay_range * v_period_range),
    upper(b.stay_range * v_period_range) - 1,
    interval '1 day'
  ) AS gs
  WHERE b.status IN ('confirmed', 'completed')
    AND b.stay_range && v_period_range;

  v_occupancy_rate := ROUND(
    (COALESCE(v_occupied_nights, 0)::numeric / v_total_period_nights::numeric) * 100.0,
    2
  );

  -- 4. Outstanding balance (sum of per-booking remaining_amount on confirmed + completed in period)
  WITH period_bookings AS (
    SELECT
      b.id,
      b.total_amount,
      COALESCE((
        SELECT SUM(CASE WHEN p.payment_type = 'refund' THEN -p.amount ELSE p.amount END)
        FROM public.payments p
        WHERE p.booking_id = b.id
          AND p.status = 'verified'
      ), 0)::bigint AS net_paid
    FROM public.bookings b
    WHERE b.status IN ('confirmed', 'completed')
      AND b.check_in BETWEEN p_start AND p_end
  )
  SELECT COALESCE(SUM(GREATEST(0, pb.total_amount - pb.net_paid)), 0)::bigint
  INTO v_outstanding_balance
  FROM period_bookings pb;

  RETURN QUERY
  SELECT
    p_start,
    p_end,
    v_total_period_nights,
    v_verified_inflow,
    v_verified_refund,
    (v_verified_inflow - v_verified_refund)::bigint,
    v_booking_count,
    v_gross_booking_value,
    COALESCE(v_occupied_nights, 0),
    v_occupancy_rate,
    v_outstanding_balance;
END;
$$;
REVOKE ALL ON FUNCTION public.get_financial_report(date, date)
  FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.get_financial_report(date, date)
  TO authenticated;

-- -----------------------------------------------------------------------------
-- 13. Admin RPC: public.create_blocked_date(p_start_date, p_end_date, p_reason)
--     Safe atomic insertion under advisory lock 72301 with active-booking check.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_blocked_date(
  p_start_date date,
  p_end_date date,
  p_reason text
)
RETURNS TABLE (
  id uuid,
  start_date date,
  end_date date,
  reason text,
  created_by uuid,
  created_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_reason text := NULLIF(btrim(COALESCE(p_reason, '')), '');
  v_range daterange;
  v_conflict_code text;
  v_blocked public.blocked_dates%ROWTYPE;
BEGIN
  IF NOT private.is_admin() THEN
    RAISE EXCEPTION 'UNAUTHORIZED: Akses ditolak. Hanya pengelola yang diizinkan.'
      USING ERRCODE = '42501';
  END IF;

  IF p_start_date IS NULL OR p_end_date IS NULL OR p_end_date <= p_start_date THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Tanggal selesai blokir harus setelah tanggal mulai.'
      USING ERRCODE = 'P0001';
  END IF;

  IF v_reason IS NULL THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Alasan blokir tanggal wajib diisi.'
      USING ERRCODE = 'P0001';
  END IF;

  PERFORM pg_advisory_xact_lock(72301);
  PERFORM private.expire_stale_holds();

  v_range := daterange(p_start_date, p_end_date, '[)');

  SELECT b.booking_code
  INTO v_conflict_code
  FROM public.bookings b
  WHERE b.status IN ('awaiting_payment', 'awaiting_confirmation', 'confirmed')
    AND b.stay_range && v_range
  LIMIT 1;

  IF v_conflict_code IS NOT NULL THEN
    RAISE EXCEPTION 'DATE_CONFLICT: Tidak dapat memblokir tanggal karena bertabrakan dengan pemesanan aktif (%).', v_conflict_code
      USING ERRCODE = 'P0001';
  END IF;

  INSERT INTO public.blocked_dates (
    start_date,
    end_date,
    reason,
    created_by
  )
  VALUES (
    p_start_date,
    p_end_date,
    v_reason,
    (SELECT auth.uid())
  )
  RETURNING * INTO v_blocked;

  RETURN QUERY
  SELECT
    v_blocked.id,
    v_blocked.start_date,
    v_blocked.end_date,
    v_blocked.reason,
    v_blocked.created_by,
    v_blocked.created_at;
END;
$$;
REVOKE ALL ON FUNCTION public.create_blocked_date(date, date, text)
  FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.create_blocked_date(date, date, text)
  TO authenticated;
