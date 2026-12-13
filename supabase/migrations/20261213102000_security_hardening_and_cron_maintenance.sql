-- ============================================================================
-- Migration: Security Hardening, Least-Privilege Revokes, RPC Date Bounds,
-- Duplicate Index Cleanup, and Bounded pg_cron Log Retention
-- ============================================================================

-- 1. Least privilege: revoke TRUNCATE (which bypasses RLS!), REFERENCES, TRIGGER
--    from anon and authenticated across all public tables + future tables.
REVOKE TRUNCATE, REFERENCES, TRIGGER ON ALL TABLES IN SCHEMA public FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  REVOKE TRUNCATE, REFERENCES, TRIGGER ON TABLES FROM anon, authenticated;

-- 2. Drop strictly redundant duplicate index (payments_status_created_at_idx already leads with status)
DROP INDEX IF EXISTS public.payments_status_idx;

-- 3. Harden get_public_availability: clamp date bounds to prevent date overflow / scraping
CREATE OR REPLACE FUNCTION public.get_public_availability(
  p_from date,
  p_to date,
  p_room_id uuid DEFAULT NULL::uuid
)
RETURNS TABLE(unavailable_date date, reason_type text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_from date;
  v_to date;
  v_window daterange;
  v_target_room_id uuid := p_room_id;
  v_total_units integer := 0;
BEGIN
  IF p_from IS NULL OR p_to IS NULL OR p_to < p_from THEN
    RETURN;
  END IF;

  v_from := GREATEST(CURRENT_DATE - 31, LEAST(p_from, CURRENT_DATE + 730));
  v_to := LEAST(p_to, v_from + 365, CURRENT_DATE + 1095);
  IF v_to < v_from THEN
    RETURN;
  END IF;

  IF v_target_room_id IS NULL THEN
    SELECT r.id INTO v_target_room_id
    FROM public.rooms r
    WHERE r.is_active = true
    ORDER BY r.sort_order ASC, r.created_at ASC
    LIMIT 1;
  END IF;

  IF v_target_room_id IS NULL THEN
    RETURN;
  END IF;

  v_window := daterange(v_from, v_to + 1, '[)');

  IF EXISTS (
    SELECT 1 FROM public.bookings b
    WHERE b.status = 'awaiting_payment' AND b.hold_expires_at IS NOT NULL AND b.hold_expires_at <= now()
  ) THEN
    PERFORM pg_advisory_xact_lock(72301);
    PERFORM private.expire_stale_holds();
  END IF;

  SELECT COUNT(*)::integer
  INTO v_total_units
  FROM public.room_units u
  WHERE u.room_id = v_target_room_id
    AND u.is_active = true;

  IF v_total_units <= 0 THEN
    RETURN QUERY
    SELECT gs::date AS unavailable_date, 'blocked'::text AS reason_type
    FROM generate_series(v_from, v_to, interval '1 day') AS gs;
    RETURN;
  END IF;

  RETURN QUERY
  WITH active_units AS (
    SELECT u.id AS uid
    FROM public.room_units u
    WHERE u.room_id = v_target_room_id
      AND u.is_active = true
  ),
  unit_booked_days AS (
    SELECT b.room_unit_id AS uid, gs::date AS d, 1 AS is_booked
    FROM public.bookings b
    JOIN active_units au ON au.uid = b.room_unit_id
    CROSS JOIN LATERAL generate_series(
      GREATEST(v_from, lower(b.stay_range)),
      LEAST(v_to, upper(b.stay_range) - 1),
      interval '1 day'
    ) AS gs
    WHERE b.status IN ('awaiting_payment', 'awaiting_confirmation', 'confirmed')
      AND b.stay_range && v_window
  ),
  unit_blocked_days AS (
    SELECT au.uid AS uid, gs::date AS d, 0 AS is_booked
    FROM public.blocked_dates bd
    JOIN active_units au
      ON bd.room_unit_id = au.uid
      OR (bd.room_unit_id IS NULL AND (bd.room_id IS NULL OR bd.room_id = v_target_room_id))
    CROSS JOIN LATERAL generate_series(
      GREATEST(v_from, lower(bd.blocked_range)),
      LEAST(v_to, upper(bd.blocked_range) - 1),
      interval '1 day'
    ) AS gs
    WHERE bd.blocked_range && v_window
  ),
  unit_unavailable AS (
    SELECT uid, d, MAX(is_booked) AS is_booked
    FROM (
      SELECT uid, d, is_booked FROM unit_booked_days
      UNION ALL
      SELECT uid, d, is_booked FROM unit_blocked_days
    ) raw_u
    GROUP BY uid, d
  )
  SELECT
    uu.d AS unavailable_date,
    CASE WHEN SUM(uu.is_booked) > 0 THEN 'booked'::text ELSE 'blocked'::text END AS reason_type
  FROM unit_unavailable uu
  GROUP BY uu.d
  HAVING COUNT(DISTINCT uu.uid) >= v_total_units
  ORDER BY uu.d ASC;
END;
$function$;

-- 4. Harden get_all_rooms_public_availability: clamp date bounds
CREATE OR REPLACE FUNCTION public.get_all_rooms_public_availability(
  p_from date,
  p_to date
)
RETURNS TABLE(room_id uuid, unavailable_date date, reason_type text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_from date;
  v_to date;
  v_window daterange;
BEGIN
  IF p_from IS NULL OR p_to IS NULL OR p_to < p_from THEN
    RETURN;
  END IF;

  v_from := GREATEST(CURRENT_DATE - 31, LEAST(p_from, CURRENT_DATE + 730));
  v_to := LEAST(p_to, v_from + 365, CURRENT_DATE + 1095);
  IF v_to < v_from THEN
    RETURN;
  END IF;

  v_window := daterange(v_from, v_to + 1, '[)');

  IF EXISTS (
    SELECT 1 FROM public.bookings b
    WHERE b.status = 'awaiting_payment' AND b.hold_expires_at IS NOT NULL AND b.hold_expires_at <= now()
  ) THEN
    PERFORM pg_advisory_xact_lock(72301);
    PERFORM private.expire_stale_holds();
  END IF;

  RETURN QUERY
  WITH active_rooms AS (
    SELECT
      r.id AS rid,
      COUNT(u.id)::integer AS total_units
    FROM public.rooms r
    LEFT JOIN public.room_units u
      ON u.room_id = r.id AND u.is_active = true
    WHERE r.is_active = true
    GROUP BY r.id
  ),
  active_units AS (
    SELECT u.id AS uid, u.room_id AS rid
    FROM public.room_units u
    JOIN active_rooms ar ON ar.rid = u.room_id
    WHERE u.is_active = true
  ),
  unit_booked_days AS (
    SELECT au.rid, au.uid, gs::date AS d, 1 AS is_booked
    FROM public.bookings b
    JOIN active_units au ON au.uid = b.room_unit_id
    CROSS JOIN LATERAL generate_series(
      GREATEST(v_from, lower(b.stay_range)),
      LEAST(v_to, upper(b.stay_range) - 1),
      interval '1 day'
    ) AS gs
    WHERE b.status IN ('awaiting_payment', 'awaiting_confirmation', 'confirmed')
      AND b.stay_range && v_window
  ),
  unit_blocked_days AS (
    SELECT au.rid, au.uid, gs::date AS d, 0 AS is_booked
    FROM public.blocked_dates bd
    JOIN active_units au
      ON bd.room_unit_id = au.uid
      OR (bd.room_unit_id IS NULL AND (bd.room_id IS NULL OR bd.room_id = au.rid))
    CROSS JOIN LATERAL generate_series(
      GREATEST(v_from, lower(bd.blocked_range)),
      LEAST(v_to, upper(bd.blocked_range) - 1),
      interval '1 day'
    ) AS gs
    WHERE bd.blocked_range && v_window
  ),
  unit_unavailable AS (
    SELECT rid, uid, d, MAX(is_booked) AS is_booked
    FROM (
      SELECT rid, uid, d, is_booked FROM unit_booked_days
      UNION ALL
      SELECT rid, uid, d, is_booked FROM unit_blocked_days
    ) raw_u
    GROUP BY rid, uid, d
  ),
  full_days AS (
    SELECT
      uu.rid,
      uu.d,
      CASE WHEN SUM(uu.is_booked) > 0 THEN 'booked'::text ELSE 'blocked'::text END AS r_type
    FROM unit_unavailable uu
    JOIN active_rooms ar ON ar.rid = uu.rid
    WHERE ar.total_units > 0
    GROUP BY uu.rid, uu.d, ar.total_units
    HAVING COUNT(DISTINCT uu.uid) >= ar.total_units
  ),
  empty_room_days AS (
    SELECT ar.rid, gs::date AS d, 'blocked'::text AS r_type
    FROM active_rooms ar
    CROSS JOIN LATERAL generate_series(v_from, v_to, interval '1 day') AS gs
    WHERE ar.total_units = 0
  )
  SELECT res.rid AS room_id, res.d AS unavailable_date, res.r_type AS reason_type
  FROM (
    SELECT rid, d, r_type FROM full_days
    UNION ALL
    SELECT rid, d, r_type FROM empty_room_days
  ) res
  ORDER BY res.rid ASC, res.d ASC;
END;
$function$;

-- 5. Harden create_guest_booking: enforce 12-month online booking horizon on DB layer
CREATE OR REPLACE FUNCTION public.create_guest_booking(
  p_check_in date,
  p_check_out date,
  p_guest_name text,
  p_guest_whatsapp text,
  p_guest_email text DEFAULT NULL::text,
  p_guest_count smallint DEFAULT 1,
  p_special_requests text DEFAULT NULL::text,
  p_requester_ip_hash text DEFAULT NULL::text,
  p_room_id uuid DEFAULT NULL::uuid
)
RETURNS TABLE(
  id uuid,
  booking_code text,
  customer_id uuid,
  room_id uuid,
  room_name_snapshot text,
  room_unit_id uuid,
  room_unit_label_snapshot text,
  check_in date,
  check_out date,
  nights_count integer,
  guest_count smallint,
  status public.booking_status,
  hold_expires_at timestamp with time zone,
  price_breakdown jsonb,
  subtotal_amount bigint,
  discount_amount bigint,
  extra_charge_amount bigint,
  total_amount bigint,
  dp_percentage_snapshot smallint,
  dp_amount bigint,
  created_at timestamp with time zone
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_settings public.villa_settings%ROWTYPE;
  v_room public.rooms%ROWTYPE;
  v_unit public.room_units%ROWTYPE;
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

  SELECT * INTO v_settings FROM public.villa_settings vs WHERE vs.id = 1;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'INTERNAL_ERROR: Pengaturan villa belum tersedia.' USING ERRCODE = 'P0001';
  END IF;

  IF p_room_id IS NOT NULL THEN
    SELECT * INTO v_room FROM public.rooms r WHERE r.id = p_room_id AND r.is_active = true;
  ELSE
    SELECT * INTO v_room FROM public.rooms r WHERE r.is_active = true ORDER BY r.sort_order ASC, r.created_at ASC LIMIT 1;
  END IF;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Tipe kamar yang dipilih tidak tersedia.' USING ERRCODE = 'P0001';
  END IF;

  v_today := (now() AT TIME ZONE v_settings.timezone)::date;

  IF v_guest_name = '' THEN RAISE EXCEPTION 'VALIDATION_ERROR: Nama lengkap wajib diisi.' USING ERRCODE = 'P0001'; END IF;
  IF v_guest_whatsapp !~ '^628[0-9]{7,12}$' THEN RAISE EXCEPTION 'VALIDATION_ERROR: Nomor WhatsApp tidak valid. Gunakan format Indonesia (628..., 10–15 digit).' USING ERRCODE = 'P0001'; END IF;
  IF p_check_in IS NULL OR p_check_out IS NULL OR p_check_out <= p_check_in THEN RAISE EXCEPTION 'VALIDATION_ERROR: Tanggal check-out harus setelah tanggal check-in.' USING ERRCODE = 'P0001'; END IF;
  IF p_check_in < v_today THEN RAISE EXCEPTION 'VALIDATION_ERROR: Tanggal check-in tidak boleh sebelum hari ini.' USING ERRCODE = 'P0001'; END IF;
  IF p_check_in > (v_today + 365) THEN RAISE EXCEPTION 'VALIDATION_ERROR: Pemesanan online hanya tersedia hingga 12 bulan ke depan.' USING ERRCODE = 'P0001'; END IF;

  v_nights := (p_check_out - p_check_in);
  IF v_nights > v_settings.max_nights_online THEN RAISE EXCEPTION 'VALIDATION_ERROR: Maksimal lama menginap per pemesanan online adalah % malam.', v_settings.max_nights_online USING ERRCODE = 'P0001'; END IF;
  IF p_guest_count IS NULL OR p_guest_count < 1 OR p_guest_count > v_room.max_guests THEN RAISE EXCEPTION 'VALIDATION_ERROR: Jumlah tamu untuk % harus antara 1 hingga % orang.', v_room.name, v_room.max_guests USING ERRCODE = 'P0001'; END IF;
  IF v_special_requests IS NOT NULL AND char_length(v_special_requests) > 500 THEN RAISE EXCEPTION 'VALIDATION_ERROR: Catatan permintaan khusus maksimal 500 karakter.' USING ERRCODE = 'P0001'; END IF;

  IF v_ip_hash IS NOT NULL THEN
    SELECT COUNT(*)::integer INTO v_recent_attempts
    FROM public.rate_limit_events rle
    WHERE rle.action_key = 'create_guest_booking' AND rle.actor_hash = v_ip_hash AND rle.created_at > now() - interval '15 minutes';
    IF v_recent_attempts >= 5 THEN RAISE EXCEPTION 'RATE_LIMITED: Terlalu banyak percobaan pemesanan. Silakan coba lagi dalam 15 menit.' USING ERRCODE = 'P0001'; END IF;
  END IF;

  IF EXISTS (SELECT 1 FROM public.bookings b WHERE b.status = 'awaiting_payment' AND b.guest_whatsapp = v_guest_whatsapp) THEN
    RAISE EXCEPTION 'ACTIVE_HOLD_EXISTS: Nomor WhatsApp ini masih memiliki pesanan yang menunggu pembayaran. Silakan selesaikan pembayaran pesanan sebelumnya terlebih dahulu.' USING ERRCODE = 'P0001';
  END IF;
  IF v_ip_hash IS NOT NULL AND EXISTS (SELECT 1 FROM public.bookings b WHERE b.status = 'awaiting_payment' AND b.requester_ip_hash = v_ip_hash) THEN
    RAISE EXCEPTION 'ACTIVE_HOLD_EXISTS: Masih ada pesanan yang menunggu pembayaran dari perangkat ini. Silakan selesaikan pembayaran terlebih dahulu.' USING ERRCODE = 'P0001';
  END IF;

  v_stay_range := daterange(p_check_in, p_check_out, '[)');

  SELECT u.*
  INTO v_unit
  FROM public.room_units u
  WHERE u.room_id = v_room.id
    AND u.is_active = true
    AND NOT EXISTS (
      SELECT 1
      FROM public.blocked_dates bd
      WHERE bd.blocked_range && v_stay_range
        AND (
          bd.room_unit_id = u.id
          OR (bd.room_unit_id IS NULL AND (bd.room_id IS NULL OR bd.room_id = v_room.id))
        )
    )
    AND NOT EXISTS (
      SELECT 1
      FROM public.bookings b
      WHERE b.room_unit_id = u.id
        AND b.status IN ('awaiting_payment', 'awaiting_confirmation', 'confirmed')
        AND b.stay_range && v_stay_range
    )
  ORDER BY u.sort_order ASC, u.unit_number ASC
  LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'DATE_CONFLICT: Maaf, seluruh unit untuk % sudah terisi atau tidak tersedia pada tanggal yang dipilih. Silakan pilih tanggal atau tipe kamar lain.', v_room.name
      USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_pricing FROM private.calculate_stay_pricing(v_room.id, p_check_in, p_check_out, 0, 0, NULL);

  INSERT INTO public.customers (full_name, whatsapp_number, email)
  VALUES (v_guest_name, v_guest_whatsapp, v_guest_email)
  ON CONFLICT (whatsapp_number) DO UPDATE
  SET full_name = EXCLUDED.full_name, email = COALESCE(EXCLUDED.email, public.customers.email)
  RETURNING public.customers.id INTO v_customer_id;

  v_booking_code := private.generate_booking_code(now());
  v_hold_expires_at := now() + make_interval(hours => v_settings.hold_hours);

  INSERT INTO public.bookings (
    booking_code, customer_id, room_id, room_name_snapshot,
    room_unit_id, room_unit_label_snapshot,
    guest_name, guest_whatsapp, guest_email,
    check_in, check_out, nights_count, guest_count, special_requests,
    status, source, hold_expires_at, requester_ip_hash,
    price_breakdown, subtotal_amount, discount_amount, extra_charge_amount,
    dp_percentage_snapshot, dp_amount
  )
  VALUES (
    v_booking_code, v_customer_id, v_room.id, v_room.name,
    v_unit.id, v_unit.unit_label,
    v_guest_name, v_guest_whatsapp, v_guest_email,
    p_check_in, p_check_out, v_pricing.nights_count, p_guest_count, v_special_requests,
    'awaiting_payment', 'website', v_hold_expires_at, v_ip_hash,
    v_pricing.price_breakdown, v_pricing.subtotal_amount, 0, 0,
    v_pricing.dp_percentage_snapshot, v_pricing.dp_amount
  )
  RETURNING * INTO v_booking;

  IF v_ip_hash IS NOT NULL THEN
    INSERT INTO public.rate_limit_events (action_key, actor_hash) VALUES ('create_guest_booking', v_ip_hash);
  END IF;

  RETURN QUERY
  SELECT
    v_booking.id, v_booking.booking_code, v_booking.customer_id,
    v_booking.room_id, v_booking.room_name_snapshot,
    v_booking.room_unit_id, v_booking.room_unit_label_snapshot,
    v_booking.check_in, v_booking.check_out, v_booking.nights_count, v_booking.guest_count,
    v_booking.status, v_booking.hold_expires_at, v_booking.price_breakdown,
    v_booking.subtotal_amount, v_booking.discount_amount, v_booking.extra_charge_amount,
    v_booking.total_amount, v_booking.dp_percentage_snapshot, v_booking.dp_amount, v_booking.created_at;
END;
$function$;

-- Re-verify strict RPC grants
REVOKE ALL ON FUNCTION public.create_guest_booking(date, date, text, text, text, smallint, text, text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_guest_booking(date, date, text, text, text, smallint, text, text, uuid) TO service_role;

REVOKE ALL ON FUNCTION public.get_public_availability(date, date, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_availability(date, date, uuid) TO anon, authenticated, service_role;

REVOKE ALL ON FUNCTION public.get_all_rooms_public_availability(date, date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_all_rooms_public_availability(date, date) TO anon, authenticated, service_role;

-- 6. Bound pg_cron job_run_details retention to 7 days so Free Tier 500 MB DB never bloats
DELETE FROM cron.job_run_details WHERE end_time < now() - interval '7 days';

DO $$
DECLARE
  v_job_id bigint;
BEGIN
  SELECT jobid INTO v_job_id FROM cron.job WHERE jobname = 'villa-maintenance';
  IF v_job_id IS NOT NULL THEN
    PERFORM cron.unschedule(v_job_id);
  END IF;

  PERFORM cron.schedule(
    'villa-maintenance',
    '*/15 * * * *',
    $cron$
      DO $job$
      BEGIN
        PERFORM pg_advisory_xact_lock(72301);
        PERFORM private.expire_stale_holds();
        DELETE FROM public.rate_limit_events
        WHERE created_at < now() - interval '24 hours';
        DELETE FROM cron.job_run_details
        WHERE end_time < now() - interval '7 days';
      END;
      $job$;
    $cron$
  );
END $$;
