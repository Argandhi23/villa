-- =============================================================================
-- Migration 8: Qualify Table Aliases in RPCs to Eliminate PL/pgSQL OUT Variable
--              Ambiguity (e.g., created_at in create_guest_booking)
-- Project: Villa Pondok Rummi
-- =============================================================================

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
  FROM public.villa_settings vs
  WHERE vs.id = 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'INTERNAL_ERROR: Pengaturan villa belum tersedia.'
      USING ERRCODE = 'P0001';
  END IF;

  v_today := (now() AT TIME ZONE v_settings.timezone)::date;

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

  IF v_ip_hash IS NOT NULL THEN
    SELECT COUNT(*)::integer
    INTO v_recent_attempts
    FROM public.rate_limit_events rle
    WHERE rle.action_key = 'create_guest_booking'
      AND rle.actor_hash = v_ip_hash
      AND rle.created_at > now() - interval '15 minutes';

    IF v_recent_attempts >= 5 THEN
      RAISE EXCEPTION 'RATE_LIMITED: Terlalu banyak percobaan pemesanan. Silakan coba lagi dalam 15 menit.'
        USING ERRCODE = 'P0001';
    END IF;
  END IF;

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

  SELECT *
  INTO v_pricing
  FROM private.calculate_stay_pricing(p_check_in, p_check_out, 0, 0, NULL);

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
    FROM public.rate_limit_events rle
    WHERE rle.action_key = 'upload_payment_proof'
      AND rle.actor_hash = v_ip_hash
      AND rle.created_at > now() - interval '15 minutes';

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
    UPDATE public.bookings b
    SET
      status = 'awaiting_confirmation',
      hold_expires_at = NULL
    WHERE b.id = v_booking.id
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
