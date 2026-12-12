-- =============================================================================
-- Migration 12: Multi-Unit Inventory (17 Physical Rooms across 6 Room Types),
-- Official Per-Room Facilities, Telaga Sarangan Copy, Official WA & Maps
-- Project: Villa Pondok Rumi
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Add full official `facilities` checklist column to `public.rooms`
-- -----------------------------------------------------------------------------
ALTER TABLE public.rooms
  ADD COLUMN IF NOT EXISTS facilities text[] NOT NULL DEFAULT '{}'::text[];

-- Update all 6 room types with official names (+ room numbers), pricing,
-- capacities, official facility checklists, and Telaga Sarangan wording
UPDATE public.rooms
SET
  name = v.name,
  short_description = v.short_description,
  description = v.description,
  weekday_price = v.weekday_price,
  weekend_price = v.weekend_price,
  max_guests = v.max_guests,
  bed_type = v.bed_type,
  highlights = v.highlights,
  facilities = v.facilities,
  sort_order = v.sort_order,
  is_active = true
FROM (
  VALUES
    (
      'kamar-standard',
      'Kamar Standard (No. 1 & 2)',
      'Kamar nyaman di pinggir telaga (Kamar 1 & 2) dengan view Telaga Sarangan, Wi-Fi, televisi, free drink, wastafel bercermin, dan kamar mandi dalam air hangat.',
      'Pilihan hemat yang nyaman untuk beristirahat tenang di pinggir Telaga Sarangan pada unit Kamar 1 dan Kamar 2. Dilengkapi kasur nyaman, meja kecil, Wi-Fi, televisi, free drink, handuk bersih, serta kamar mandi dalam lengkap dengan wastafel + cermin, shower, air hangat, toilet duduk, dan view telaga.',
      200000::bigint,
      200000::bigint,
      2::smallint,
      'Double Bed',
      ARRAY['View Telaga', 'Wi-Fi & Televisi', 'Air Hangat & Shower', 'Free Drink']::text[],
      ARRAY[
        'Wi-Fi',
        'Televisi',
        'Kasur',
        'Meja Kecil',
        'Free Drink',
        'Handuk',
        'Kamar mandi dalam',
        'Wastafel + cermin',
        'Shower',
        'Air hangat',
        'Toilet duduk',
        'View telaga'
      ]::text[],
      1
    ),
    (
      'kamar-superior',
      'Kamar Superior (No. 15 & 16)',
      'Kamar bernuansa hangat (Kamar 15 & 16) dengan view Telaga Sarangan, meja dan kursi, meja rias + cermin, free drink, dan kamar mandi dalam air hangat.',
      'Menghadirkan interior modern bernuansa hangat pada unit Kamar 15 dan Kamar 16. Dilengkapi kasur nyaman, meja dan kursi, meja rias + cermin, Wi-Fi, televisi, free drink, handuk bersih, kamar mandi dalam berair hangat, serta view Telaga Sarangan yang menyejukkan.',
      225000::bigint,
      225000::bigint,
      2::smallint,
      'Double Bed',
      ARRAY['View Telaga', 'Meja Rias + Cermin', 'Air Hangat', 'Free Drink']::text[],
      ARRAY[
        'Wi-Fi',
        'Televisi',
        'Kasur',
        'Meja dan kursi',
        'Meja rias + cermin',
        'Free Drink',
        'Kamar mandi dalam',
        'Air hangat',
        'Handuk',
        'View Telaga'
      ]::text[],
      2
    ),
    (
      'kamar-deluxe',
      'Kamar Deluxe (No. 5, 6, 7, 8)',
      'Kamar lebih lega (Kamar 5, 6, 7, 8) dengan sofa santai, meja rias dan cermin, Wi-Fi, televisi, serta kamar mandi dalam shower air hangat dan toilet duduk.',
      'Dirancang lebih lapang untuk kenyamanan ekstra selama berlibur di kawasan Telaga Sarangan pada unit Kamar 5, 6, 7, dan 8. Dilengkapi kasur nyaman, sofa santai, meja rias dan cermin, Wi-Fi, televisi, handuk bersih, serta kamar mandi dalam lengkap dengan shower, air hangat, dan toilet duduk.',
      250000::bigint,
      250000::bigint,
      2::smallint,
      'Double Bed',
      ARRAY['Sofa Santai', 'Meja Rias & Cermin', 'Air Hangat & Shower', 'Wi-Fi & Televisi']::text[],
      ARRAY[
        'Wi-Fi',
        'Televisi',
        'Kasur',
        'Sofa',
        'Meja rias dan cermin',
        'Kamar mandi dalam',
        'Air Hangat',
        'Shower',
        'Handuk',
        'Toilet duduk'
      ]::text[],
      3
    ),
    (
      'kamar-executive',
      'Kamar Executive (No. 4, 20, 21, 22)',
      'Kamar modern lengkap (Kamar 4, 20, 21, 22) dengan meja rias dan cermin, kursi, free drink, wastafel, serta kamar mandi dalam shower air hangat.',
      'Memadukan interior modern dan kenyamanan menyeluruh pada unit Kamar 4, 20, 21, dan 22. Dilengkapi kasur nyaman, meja rias dan cermin, kursi, Wi-Fi, televisi, free drink, wastafel, handuk bersih, serta kamar mandi dalam dengan shower, air hangat, dan WC duduk.',
      275000::bigint,
      275000::bigint,
      2::smallint,
      'Double Bed',
      ARRAY['Meja Rias & Kursi', 'Wastafel & Air Hangat', 'Free Drink', 'Wi-Fi & Televisi']::text[],
      ARRAY[
        'Wi-Fi',
        'Televisi',
        'Kasur',
        'Meja rias dan cermin',
        'Kursi',
        'Free Drink',
        'Wastafel',
        'Kamar mandi dalam',
        'Air hangat',
        'Handuk',
        'Shower',
        'WC duduk'
      ]::text[],
      4
    ),
    (
      'kamar-suite-view',
      'Kamar Suite View (No. 9, 10, 17, 18)',
      'Kamar lega dengan sofa, meja, dan balkon menghadap panorama Telaga Sarangan (Kamar 9, 10, 17, 18), lengkap dengan free drink dan air hangat.',
      'Pilihan ideal untuk tamu yang menginginkan ruang bersantai lebih luas dengan balkon menghadap langsung panorama Telaga Sarangan pada unit Kamar 9, 10, 17, dan 18. Dilengkapi kasur nyaman, sofa, meja, meja rias dan cermin, Wi-Fi, televisi, free drink, serta kamar mandi dalam lengkap dengan shower, air hangat, dan WC duduk.',
      300000::bigint,
      300000::bigint,
      3::smallint,
      'Double Bed + Sofa',
      ARRAY['Balkon + View Telaga', 'Sofa & Meja', 'Air Hangat & Shower', 'Free Drink']::text[],
      ARRAY[
        'Wi-Fi',
        'Televisi',
        'Kasur',
        'Sofa',
        'Meja',
        'Free drink',
        'Meja rias dan cermin',
        'Kamar mandi dalam',
        'Air Hangat',
        'Shower',
        'WC duduk',
        'Balkon + view telaga'
      ]::text[],
      5
    ),
    (
      'kamar-premier-view',
      'Kamar Premier View (No. 11)',
      'Unit eksklusif (Kamar 11) dengan tempat tidur ukuran besar, privat balkon menghadap langsung panorama Telaga Sarangan, free drink & snack, dan air hangat.',
      'Pengalaman menginap paling istimewa di Villa Pondok Rumi khusus pada unit Kamar 11. Menampilkan tempat tidur ukuran besar yang empuk, privat balkon yang langsung membuka ke panorama Telaga Sarangan, meja rias dan cermin, kursi, Wi-Fi, televisi, free drink & snack lengkap dengan gelas dan cangkir, handuk bersih, serta kamar mandi dalam berair hangat dan WC duduk.',
      350000::bigint,
      350000::bigint,
      2::smallint,
      'Tempat Tidur Ukuran Besar',
      ARRAY['Privat Balkon & View Telaga', 'Tempat Tidur Ukuran Besar', 'Free Drink & Snack', 'Air Hangat']::text[],
      ARRAY[
        'Wi-Fi',
        'Televisi',
        'Tempat tidur ukuran besar',
        'Meja rias dan cermin',
        'Kursi',
        'Free drink & snack',
        'Gelas dan cangkir',
        'Kamar mandi dalam',
        'Handuk',
        'Air hangat',
        'WC duduk',
        'Privat Balkon',
        'View telaga'
      ]::text[],
      6
    )
) AS v (
  slug,
  name,
  short_description,
  description,
  weekday_price,
  weekend_price,
  max_guests,
  bed_type,
  highlights,
  facilities,
  sort_order
)
WHERE public.rooms.slug = v.slug;

-- -----------------------------------------------------------------------------
-- 2. Table: public.room_units (17 Physical Room Units)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.room_units (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  unit_number text NOT NULL UNIQUE CHECK (char_length(btrim(unit_number)) BETWEEN 1 AND 20),
  unit_label text NOT NULL CHECK (char_length(btrim(unit_label)) BETWEEN 1 AND 60),
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS room_units_room_id_sort_idx
  ON public.room_units (room_id, sort_order);

DROP TRIGGER IF EXISTS room_units_set_updated_at ON public.room_units;
CREATE TRIGGER room_units_set_updated_at
  BEFORE UPDATE ON public.room_units
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.room_units ENABLE ROW LEVEL SECURITY;

REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON TABLE public.room_units FROM anon;

DROP POLICY IF EXISTS "anon_select_active_room_units" ON public.room_units;
CREATE POLICY "anon_select_active_room_units"
  ON public.room_units
  FOR SELECT
  TO anon
  USING (is_active = true);

DROP POLICY IF EXISTS "admin_select_room_units" ON public.room_units;
CREATE POLICY "admin_select_room_units"
  ON public.room_units
  FOR SELECT
  TO authenticated
  USING ((SELECT private.is_admin()));

DROP POLICY IF EXISTS "admin_insert_room_units" ON public.room_units;
CREATE POLICY "admin_insert_room_units"
  ON public.room_units
  FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT private.is_admin()));

DROP POLICY IF EXISTS "admin_update_room_units" ON public.room_units;
CREATE POLICY "admin_update_room_units"
  ON public.room_units
  FOR UPDATE
  TO authenticated
  USING ((SELECT private.is_admin()))
  WITH CHECK ((SELECT private.is_admin()));

DROP POLICY IF EXISTS "admin_delete_room_units" ON public.room_units;
CREATE POLICY "admin_delete_room_units"
  ON public.room_units
  FOR DELETE
  TO authenticated
  USING ((SELECT private.is_admin()));

-- Seed all 17 physical room units cleanly
WITH unit_seed(room_slug, unit_number, unit_label, sort_order) AS (
  VALUES
    -- Kamar Standard (Rp 200.000): Kamar 1, 2
    ('kamar-standard', '1', 'Kamar 1', 1),
    ('kamar-standard', '2', 'Kamar 2', 2),
    -- Kamar Superior (Rp 225.000): Kamar 15, 16
    ('kamar-superior', '15', 'Kamar 15', 1),
    ('kamar-superior', '16', 'Kamar 16', 2),
    -- Kamar Deluxe (Rp 250.000): Kamar 5, 6, 7, 8
    ('kamar-deluxe', '5', 'Kamar 5', 1),
    ('kamar-deluxe', '6', 'Kamar 6', 2),
    ('kamar-deluxe', '7', 'Kamar 7', 3),
    ('kamar-deluxe', '8', 'Kamar 8', 4),
    -- Kamar Executive (Rp 275.000): Kamar 4, 20, 21, 22
    ('kamar-executive', '4', 'Kamar 4', 1),
    ('kamar-executive', '20', 'Kamar 20', 2),
    ('kamar-executive', '21', 'Kamar 21', 3),
    ('kamar-executive', '22', 'Kamar 22', 4),
    -- Kamar Suite View (Rp 300.000): Kamar 9, 10, 17, 18
    ('kamar-suite-view', '9', 'Kamar 9', 1),
    ('kamar-suite-view', '10', 'Kamar 10', 2),
    ('kamar-suite-view', '17', 'Kamar 17', 3),
    ('kamar-suite-view', '18', 'Kamar 18', 4),
    -- Kamar Premier View (Rp 350.000): Kamar 11
    ('kamar-premier-view', '11', 'Kamar 11', 1)
)
INSERT INTO public.room_units (room_id, unit_number, unit_label, sort_order, is_active)
SELECT r.id, s.unit_number, s.unit_label, s.sort_order, true
FROM unit_seed s
JOIN public.rooms r ON r.slug = s.room_slug
ON CONFLICT (unit_number) DO UPDATE
SET
  room_id = EXCLUDED.room_id,
  unit_label = EXCLUDED.unit_label,
  sort_order = EXCLUDED.sort_order,
  is_active = true;

-- -----------------------------------------------------------------------------
-- 3. Update villa_settings, villa_facilities & villa_gallery (Telaga Sarangan)
-- -----------------------------------------------------------------------------
UPDATE public.villa_settings
SET
  name = 'Villa Pondok Rumi',
  tagline = 'Penginapan tenang di pinggir telaga dengan 6 pilihan tipe kamar nyaman dan panorama Telaga Sarangan, mulai Rp 200.000 per malam.',
  short_description = 'Villa Pondok Rumi di pinggir Telaga Sarangan menghadirkan 6 tipe kamar (17 unit kamar) mulai dari Kamar Standard hingga Premier View, lengkap dengan Wi-Fi, televisi, air hangat, dan kamar mandi dalam.',
  full_description = E'Villa Pondok Rumi adalah pilihan penginapan yang bersih, rapi, dan hangat di pinggir Telaga Sarangan bagi wisatawan keluarga, pasangan, maupun perjalanan kerja.\n\nTersedia 6 pilihan tipe kamar dengan total 17 unit kamar fisik sesuai kebutuhan dan anggaran Anda—mulai dari Kamar Standard (No. 1 & 2, Rp 200.000/malam), Kamar Superior (No. 15 & 16, Rp 225.000/malam), Kamar Deluxe (No. 5, 6, 7, 8, Rp 250.000/malam), Kamar Executive (No. 4, 20, 21, 22, Rp 275.000/malam), hingga Kamar Suite View (No. 9, 10, 17, 18, Rp 300.000/malam) dan Kamar Premier View (No. 11, Rp 350.000/malam) dengan balkon menghadap langsung panorama Telaga Sarangan.\n\nSetiap pemesanan diproses transparan secara daring dengan rincian biaya per malam yang jelas, kalender ketersediaan real-time per tipe kamar, serta konfirmasi langsung bersama pengelola.',
  address = 'Jl. Sarangan-Cemorosewu RT.01/RW.01, Sarangan, Kec. Plaosan, Kabupaten Magetan, Jawa Timur 63361',
  maps_url = 'https://maps.app.goo.gl/eQ748JzFL7w275Jd8?g_st=ic',
  whatsapp_number = '628176652835',
  max_guests = 38,
  bedrooms = 17,
  bathrooms = 17,
  weekday_price = 200000,
  weekend_price = 200000
WHERE id = 1;

DELETE FROM public.villa_facilities;

INSERT INTO public.villa_facilities (name, description, icon_name, is_featured, sort_order, is_active)
VALUES
  ('Wi-Fi', 'Koneksi internet Wi-Fi tersedia di seluruh 17 unit kamar untuk bekerja santai maupun hiburan.', 'wifi', true, 1, true),
  ('Televisi', 'Fasilitas televisi tersedia di seluruh tipe kamar untuk menemani waktu istirahat Anda.', 'tv', true, 2, true),
  ('View & Balkon Telaga Sarangan', 'Pemandangan Telaga Sarangan pada tipe Standard & Superior serta balkon langsung menghadap telaga pada tipe Suite View & Premier View.', 'mountain', true, 3, true),
  ('Air Hangat & Kamar Mandi Dalam', 'Seluruh kamar dilengkapi kamar mandi dalam bersih, air hangat, handuk, serta toilet/WC duduk.', 'shower-head', true, 4, true),
  ('Free Drink & Snack', 'Tersedia free drink di tipe Standard, Superior, Executive, dan Suite View, serta free drink & snack lengkap dengan gelas dan cangkir di Kamar 11.', 'coffee', true, 5, true),
  ('Meja Rias & Cermin', 'Meja rias bercermin tertata rapi di dalam kamar (serta wastafel bercermin pada tipe Standard & Executive).', 'sparkles', true, 6, true),
  ('Sofa & Area Duduk', 'Sofa santai tersedia pada tipe Deluxe dan Suite View, serta kursi nyaman di tipe Superior, Executive, dan Premier View.', 'sofa', false, 7, true),
  ('Kamar Bebas Asap Rokok', 'Seluruh area kamar dijaga tetap bersih, segar, dan bebas asap rokok demi kenyamanan bersama.', 'shield-check', false, 8, true);

-- Replace every mention of 'perairan' / 'danau' in villa_gallery captions & alt_text
UPDATE public.villa_gallery
SET
  caption = replace(
    replace(
      replace(
        replace(
          replace(COALESCE(caption, ''), 'panorama perairan', 'panorama Telaga Sarangan'),
          'pemandangan danau', 'panorama Telaga Sarangan'
        ),
        'panorama danau', 'panorama Telaga Sarangan'
      ),
      'perairan', 'Telaga Sarangan'
    ),
    'danau', 'Telaga Sarangan'
  ),
  alt_text = replace(
    replace(
      replace(
        replace(
          replace(alt_text, 'panorama perairan', 'panorama Telaga Sarangan'),
          'pemandangan danau', 'panorama Telaga Sarangan'
        ),
        'panorama danau', 'panorama Telaga Sarangan'
      ),
      'perairan', 'Telaga Sarangan'
    ),
    'danau', 'Telaga Sarangan'
  )
WHERE caption ~* '(perairan|danau)' OR alt_text ~* '(perairan|danau)';

-- -----------------------------------------------------------------------------
-- 4. Multi-Unit Columns & Per-Unit GiST Constraint on public.bookings
-- -----------------------------------------------------------------------------
ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS room_unit_id uuid REFERENCES public.room_units(id) ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS room_unit_label_snapshot text NOT NULL DEFAULT '';

-- Backfill existing bookings to the first unit of their room_id
UPDATE public.bookings b
SET
  room_unit_id = u.id,
  room_unit_label_snapshot = u.unit_label
FROM (
  SELECT DISTINCT ON (ru.room_id) ru.room_id, ru.id, ru.unit_label
  FROM public.room_units ru
  ORDER BY ru.room_id, ru.sort_order ASC, ru.unit_number ASC
) u
WHERE u.room_id = b.room_id
  AND b.room_unit_id IS NULL;

-- Sync label snapshot for any rows missing it
UPDATE public.bookings b
SET room_unit_label_snapshot = ru.unit_label
FROM public.room_units ru
WHERE b.room_unit_id = ru.id
  AND (b.room_unit_label_snapshot IS NULL OR btrim(b.room_unit_label_snapshot) = '');

ALTER TABLE public.bookings
  ALTER COLUMN room_unit_id SET NOT NULL;

ALTER TABLE public.bookings
  DROP CONSTRAINT IF EXISTS bookings_no_overlap_per_room;

ALTER TABLE public.bookings
  DROP CONSTRAINT IF EXISTS bookings_no_overlap_per_unit;

ALTER TABLE public.bookings
  ADD CONSTRAINT bookings_no_overlap_per_unit
  EXCLUDE USING gist (room_unit_id WITH =, stay_range WITH &&)
  WHERE (status IN ('awaiting_payment', 'awaiting_confirmation', 'confirmed'));

CREATE INDEX IF NOT EXISTS bookings_room_unit_id_check_in_idx
  ON public.bookings (room_unit_id, check_in);

-- -----------------------------------------------------------------------------
-- 5. Multi-Unit Scope on public.blocked_dates
--    - room_id IS NULL AND room_unit_id IS NULL  => blocks ALL 17 units
--    - room_id IS NOT NULL AND room_unit_id IS NULL => blocks ALL units of room_id
--    - room_unit_id IS NOT NULL => blocks that 1 specific physical unit
-- -----------------------------------------------------------------------------
ALTER TABLE public.blocked_dates
  ADD COLUMN IF NOT EXISTS room_unit_id uuid REFERENCES public.room_units(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS blocked_dates_room_unit_id_idx
  ON public.blocked_dates (room_unit_id);

CREATE OR REPLACE FUNCTION private.guard_blocked_dates_overlap()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_range daterange;
  v_conflict_code text;
  v_unit_room_id uuid;
BEGIN
  IF NEW.start_date IS NULL OR NEW.end_date IS NULL OR NEW.end_date <= NEW.start_date THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Tanggal akhir blokir harus setelah tanggal mulai.'
      USING ERRCODE = 'P0001';
  END IF;

  IF NEW.room_unit_id IS NOT NULL THEN
    SELECT ru.room_id INTO v_unit_room_id
    FROM public.room_units ru
    WHERE ru.id = NEW.room_unit_id;

    IF v_unit_room_id IS NULL THEN
      RAISE EXCEPTION 'NOT_FOUND: Unit kamar fisik yang dipilih tidak ditemukan.'
        USING ERRCODE = 'P0001';
    END IF;

    IF NEW.room_id IS NOT NULL AND NEW.room_id <> v_unit_room_id THEN
      RAISE EXCEPTION 'VALIDATION_ERROR: Unit kamar fisik tidak sesuai dengan tipe kamar yang dipilih.'
        USING ERRCODE = 'P0001';
    END IF;

    NEW.room_id := v_unit_room_id;
  END IF;

  PERFORM pg_advisory_xact_lock(72301);
  PERFORM private.expire_stale_holds();

  v_range := daterange(NEW.start_date, NEW.end_date, '[)');

  SELECT b.booking_code
  INTO v_conflict_code
  FROM public.bookings b
  WHERE b.status IN ('awaiting_payment', 'awaiting_confirmation', 'confirmed')
    AND (
      (NEW.room_unit_id IS NOT NULL AND b.room_unit_id = NEW.room_unit_id)
      OR (NEW.room_unit_id IS NULL AND NEW.room_id IS NOT NULL AND b.room_id = NEW.room_id)
      OR (NEW.room_unit_id IS NULL AND NEW.room_id IS NULL)
    )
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

DROP TRIGGER IF EXISTS blocked_dates_no_booking_overlap_trg ON public.blocked_dates;
CREATE TRIGGER blocked_dates_no_booking_overlap_trg
  BEFORE INSERT OR UPDATE OF start_date, end_date, room_id, room_unit_id ON public.blocked_dates
  FOR EACH ROW
  EXECUTE FUNCTION private.guard_blocked_dates_overlap();

-- -----------------------------------------------------------------------------
-- 6. Multi-Unit Atomic Availability & Booking RPCs
-- -----------------------------------------------------------------------------

-- 6a. get_public_availability: marks date unavailable ONLY when ALL active
--     physical units of the target room type are occupied/blocked on that night
CREATE OR REPLACE FUNCTION public.get_public_availability(
  p_from date,
  p_to date,
  p_room_id uuid DEFAULT NULL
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
  v_target_room_id uuid := p_room_id;
  v_total_units integer := 0;
BEGIN
  IF p_from IS NULL OR p_to IS NULL OR p_to < p_from THEN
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

  v_from := p_from;
  v_to := LEAST(p_to, p_from + 365);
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
$$;
REVOKE ALL ON FUNCTION public.get_public_availability(date, date, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_availability(date, date, uuid) TO anon, authenticated, service_role;

-- 6b. get_all_rooms_public_availability: multi-unit full-occupancy check per room type
CREATE OR REPLACE FUNCTION public.get_all_rooms_public_availability(
  p_from date,
  p_to date
)
RETURNS TABLE (
  room_id uuid,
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
$$;
REVOKE ALL ON FUNCTION public.get_all_rooms_public_availability(date, date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_all_rooms_public_availability(date, date) TO anon, authenticated, service_role;

-- 6c. create_guest_booking: automatically allocates first available physical unit
DROP FUNCTION IF EXISTS public.create_guest_booking(date, date, text, text, text, smallint, text, text, uuid);

CREATE OR REPLACE FUNCTION public.create_guest_booking(
  p_check_in date,
  p_check_out date,
  p_guest_name text,
  p_guest_whatsapp text,
  p_guest_email text DEFAULT NULL,
  p_guest_count smallint DEFAULT 1,
  p_special_requests text DEFAULT NULL,
  p_requester_ip_hash text DEFAULT NULL,
  p_room_id uuid DEFAULT NULL
)
RETURNS TABLE (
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

  -- Auto-allocate the first active physical unit of v_room that is free across the entire stay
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
$$;
REVOKE ALL ON FUNCTION public.create_guest_booking(date, date, text, text, text, smallint, text, text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_guest_booking(date, date, text, text, text, smallint, text, text, uuid) TO service_role;

-- 6d. create_admin_booking: supports optional explicit p_room_unit_id or auto-allocation
DROP FUNCTION IF EXISTS public.create_admin_booking(
  date, date, text, text, text, smallint, text,
  bigint, text, bigint, text, public.booking_status, text,
  bigint, public.payment_type, text, date, uuid
);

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
  p_initial_payment_date date DEFAULT NULL,
  p_room_id uuid DEFAULT NULL,
  p_room_unit_id uuid DEFAULT NULL
)
RETURNS TABLE (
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
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_settings public.villa_settings%ROWTYPE;
  v_room public.rooms%ROWTYPE;
  v_unit public.room_units%ROWTYPE;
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
  IF NOT private.is_admin() THEN RAISE EXCEPTION 'UNAUTHORIZED: Akses ditolak. Hanya pengelola yang diizinkan.' USING ERRCODE = '42501'; END IF;

  PERFORM pg_advisory_xact_lock(72301);
  PERFORM private.expire_stale_holds();

  SELECT * INTO v_settings FROM public.villa_settings vs WHERE vs.id = 1;
  IF NOT FOUND THEN RAISE EXCEPTION 'INTERNAL_ERROR: Pengaturan villa belum tersedia.' USING ERRCODE = 'P0001'; END IF;

  IF p_room_unit_id IS NOT NULL THEN
    SELECT * INTO v_unit FROM public.room_units u WHERE u.id = p_room_unit_id;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'VALIDATION_ERROR: Nomor kamar fisik yang dipilih tidak ditemukan.' USING ERRCODE = 'P0001';
    END IF;
    IF p_room_id IS NOT NULL AND v_unit.room_id <> p_room_id THEN
      RAISE EXCEPTION 'VALIDATION_ERROR: Nomor kamar fisik tidak sesuai dengan tipe kamar yang dipilih.' USING ERRCODE = 'P0001';
    END IF;
    SELECT * INTO v_room FROM public.rooms r WHERE r.id = v_unit.room_id;
  ELSIF p_room_id IS NOT NULL THEN
    SELECT * INTO v_room FROM public.rooms r WHERE r.id = p_room_id;
  ELSE
    SELECT * INTO v_room FROM public.rooms r WHERE r.is_active = true ORDER BY r.sort_order ASC, r.created_at ASC LIMIT 1;
  END IF;
  IF NOT FOUND THEN RAISE EXCEPTION 'VALIDATION_ERROR: Tipe kamar yang dipilih tidak ditemukan.' USING ERRCODE = 'P0001'; END IF;

  IF v_guest_name = '' THEN RAISE EXCEPTION 'VALIDATION_ERROR: Nama lengkap tamu wajib diisi.' USING ERRCODE = 'P0001'; END IF;
  IF v_guest_whatsapp !~ '^628[0-9]{7,12}$' THEN RAISE EXCEPTION 'VALIDATION_ERROR: Nomor WhatsApp tidak valid (format 628..., 10–15 digit).' USING ERRCODE = 'P0001'; END IF;
  IF p_check_in IS NULL OR p_check_out IS NULL OR p_check_out <= p_check_in THEN RAISE EXCEPTION 'VALIDATION_ERROR: Tanggal check-out harus setelah tanggal check-in.' USING ERRCODE = 'P0001'; END IF;
  IF p_guest_count IS NULL OR p_guest_count < 1 OR p_guest_count > v_room.max_guests THEN RAISE EXCEPTION 'VALIDATION_ERROR: Jumlah tamu untuk % harus antara 1 hingga % orang.', v_room.name, v_room.max_guests USING ERRCODE = 'P0001'; END IF;
  IF v_final_status NOT IN ('awaiting_payment', 'confirmed') THEN RAISE EXCEPTION 'VALIDATION_ERROR: Status awal booking manual hanya boleh awaiting_payment atau confirmed.' USING ERRCODE = 'P0001'; END IF;
  IF p_initial_payment_amount IS NOT NULL AND p_initial_payment_amount < 0 THEN RAISE EXCEPTION 'VALIDATION_ERROR: Nominal pembayaran awal tidak boleh negatif.' USING ERRCODE = 'P0001'; END IF;
  IF COALESCE(p_initial_payment_amount, 0) > 0 AND p_initial_payment_type NOT IN ('dp', 'pelunasan', 'tambahan') THEN RAISE EXCEPTION 'VALIDATION_ERROR: Jenis pembayaran awal harus dp, pelunasan, atau tambahan.' USING ERRCODE = 'P0001'; END IF;

  v_stay_range := daterange(p_check_in, p_check_out, '[)');

  IF p_room_unit_id IS NOT NULL THEN
    IF EXISTS (
      SELECT 1 FROM public.blocked_dates bd
      WHERE bd.blocked_range && v_stay_range
        AND (bd.room_unit_id = v_unit.id OR (bd.room_unit_id IS NULL AND (bd.room_id IS NULL OR bd.room_id = v_room.id)))
    ) THEN
      RAISE EXCEPTION 'DATE_CONFLICT: Rentang tanggal untuk % (%) bertabrakan dengan jadwal blokir.', v_unit.unit_label, v_room.name USING ERRCODE = 'P0001';
    END IF;
    IF EXISTS (
      SELECT 1 FROM public.bookings b
      WHERE b.room_unit_id = v_unit.id
        AND b.status IN ('awaiting_payment', 'awaiting_confirmation', 'confirmed')
        AND b.stay_range && v_stay_range
    ) THEN
      RAISE EXCEPTION 'DATE_CONFLICT: Rentang tanggal untuk % bertabrakan dengan pemesanan aktif lain.', v_unit.unit_label USING ERRCODE = 'P0001';
    END IF;
  ELSE
    SELECT u.*
    INTO v_unit
    FROM public.room_units u
    WHERE u.room_id = v_room.id
      AND u.is_active = true
      AND NOT EXISTS (
        SELECT 1 FROM public.blocked_dates bd
        WHERE bd.blocked_range && v_stay_range
          AND (bd.room_unit_id = u.id OR (bd.room_unit_id IS NULL AND (bd.room_id IS NULL OR bd.room_id = v_room.id)))
      )
      AND NOT EXISTS (
        SELECT 1 FROM public.bookings b
        WHERE b.room_unit_id = u.id
          AND b.status IN ('awaiting_payment', 'awaiting_confirmation', 'confirmed')
          AND b.stay_range && v_stay_range
      )
    ORDER BY u.sort_order ASC, u.unit_number ASC
    LIMIT 1;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'DATE_CONFLICT: Seluruh unit untuk % sudah terisi atau diblokir pada rentang tanggal yang dipilih.', v_room.name USING ERRCODE = 'P0001';
    END IF;
  END IF;

  SELECT * INTO v_pricing FROM private.calculate_stay_pricing(v_room.id, p_check_in, p_check_out, COALESCE(p_discount_amount, 0), COALESCE(p_extra_charge_amount, 0), NULL);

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
  SET full_name = EXCLUDED.full_name, email = COALESCE(EXCLUDED.email, public.customers.email)
  RETURNING public.customers.id INTO v_customer_id;

  v_booking_code := private.generate_booking_code(now());

  INSERT INTO public.bookings (
    booking_code, customer_id, room_id, room_name_snapshot,
    room_unit_id, room_unit_label_snapshot,
    guest_name, guest_whatsapp, guest_email,
    check_in, check_out, nights_count, guest_count, special_requests,
    status, source, hold_expires_at,
    price_breakdown, subtotal_amount, discount_amount, discount_reason,
    extra_charge_amount, extra_charge_note, dp_percentage_snapshot, dp_amount,
    admin_notes, confirmed_at
  )
  VALUES (
    v_booking_code, v_customer_id, v_room.id, v_room.name,
    v_unit.id, v_unit.unit_label,
    v_guest_name, v_guest_whatsapp, v_guest_email,
    p_check_in, p_check_out, v_pricing.nights_count, p_guest_count, v_special_requests,
    v_final_status, 'admin_manual', v_hold_expires_at,
    v_pricing.price_breakdown, v_pricing.subtotal_amount, v_pricing.discount_amount, v_discount_reason,
    v_pricing.extra_charge_amount, v_extra_charge_note, v_pricing.dp_percentage_snapshot, v_pricing.dp_amount,
    v_admin_notes, v_confirmed_at
  )
  RETURNING * INTO v_booking;

  IF COALESCE(p_initial_payment_amount, 0) > 0 THEN
    INSERT INTO public.payments (
      booking_id, payment_type, status, amount, payment_method, payment_date, admin_notes, verified_by, verified_at
    )
    VALUES (
      v_booking.id, COALESCE(p_initial_payment_type, 'dp'), 'verified', p_initial_payment_amount,
      COALESCE(NULLIF(btrim(COALESCE(p_initial_payment_method, '')), ''), 'Transfer Bank'),
      COALESCE(p_initial_payment_date, (now() AT TIME ZONE v_settings.timezone)::date),
      'Dicatat langsung saat pembuatan booking manual', (SELECT auth.uid()), now()
    )
    RETURNING public.payments.id INTO v_payment_id;
  END IF;

  RETURN QUERY
  SELECT
    v_booking.id, v_booking.booking_code, v_booking.customer_id,
    v_booking.room_id, v_booking.room_name_snapshot,
    v_booking.room_unit_id, v_booking.room_unit_label_snapshot,
    v_booking.check_in, v_booking.check_out, v_booking.nights_count, v_booking.status,
    v_booking.hold_expires_at, v_booking.subtotal_amount, v_booking.discount_amount,
    v_booking.extra_charge_amount, v_booking.total_amount, v_booking.dp_percentage_snapshot,
    v_booking.dp_amount, v_payment_id;
END;
$$;
REVOKE ALL ON FUNCTION public.create_admin_booking(
  date, date, text, text, text, smallint, text,
  bigint, text, bigint, text, public.booking_status, text,
  bigint, public.payment_type, text, date, uuid, uuid
) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.create_admin_booking(
  date, date, text, text, text, smallint, text,
  bigint, text, bigint, text, public.booking_status, text,
  bigint, public.payment_type, text, date, uuid, uuid
) TO authenticated;

-- 6e. reschedule_booking: supports optional explicit p_new_room_unit_id or smart unit retention/allocation
DROP FUNCTION IF EXISTS public.reschedule_booking(uuid, date, date, boolean, text, uuid);

CREATE OR REPLACE FUNCTION public.reschedule_booking(
  p_booking_id uuid,
  p_new_check_in date,
  p_new_check_out date,
  p_recalculate_price boolean DEFAULT true,
  p_reason text DEFAULT NULL,
  p_new_room_id uuid DEFAULT NULL,
  p_new_room_unit_id uuid DEFAULT NULL
)
RETURNS TABLE (
  booking_id uuid,
  booking_code text,
  room_id uuid,
  room_name_snapshot text,
  room_unit_id uuid,
  room_unit_label_snapshot text,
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
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_booking public.bookings%ROWTYPE;
  v_target_room public.rooms%ROWTYPE;
  v_target_unit public.room_units%ROWTYPE;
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
  IF NOT private.is_admin() THEN RAISE EXCEPTION 'UNAUTHORIZED: Akses ditolak. Hanya pengelola yang diizinkan.' USING ERRCODE = '42501'; END IF;

  PERFORM pg_advisory_xact_lock(72301);
  PERFORM private.expire_stale_holds();

  IF p_new_check_in IS NULL OR p_new_check_out IS NULL OR p_new_check_out <= p_new_check_in THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Tanggal check-out baru harus setelah tanggal check-in baru.' USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_booking FROM public.bookings b WHERE b.id = p_booking_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND: Pemesanan tidak ditemukan.' USING ERRCODE = 'P0001'; END IF;
  IF v_booking.status NOT IN ('awaiting_payment', 'awaiting_confirmation', 'confirmed') THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Hanya pemesanan aktif yang dapat dijadwalkan ulang.' USING ERRCODE = 'P0001';
  END IF;

  v_new_range := daterange(p_new_check_in, p_new_check_out, '[)');
  v_new_nights := (p_new_check_out - p_new_check_in);

  IF p_new_room_unit_id IS NOT NULL THEN
    SELECT * INTO v_target_unit FROM public.room_units u WHERE u.id = p_new_room_unit_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND: Nomor kamar fisik tujuan tidak ditemukan.' USING ERRCODE = 'P0001'; END IF;
    IF p_new_room_id IS NOT NULL AND v_target_unit.room_id <> p_new_room_id THEN
      RAISE EXCEPTION 'VALIDATION_ERROR: Nomor kamar fisik tidak sesuai dengan tipe kamar tujuan.' USING ERRCODE = 'P0001';
    END IF;
    SELECT * INTO v_target_room FROM public.rooms r WHERE r.id = v_target_unit.room_id;

    IF EXISTS (
      SELECT 1 FROM public.blocked_dates bd
      WHERE bd.blocked_range && v_new_range
        AND (bd.room_unit_id = v_target_unit.id OR (bd.room_unit_id IS NULL AND (bd.room_id IS NULL OR bd.room_id = v_target_room.id)))
    ) THEN
      RAISE EXCEPTION 'DATE_CONFLICT: Jadwal baru untuk % bertabrakan dengan tanggal yang diblokir pengelola.', v_target_unit.unit_label USING ERRCODE = 'P0001';
    END IF;
    IF EXISTS (
      SELECT 1 FROM public.bookings b
      WHERE b.id <> p_booking_id
        AND b.room_unit_id = v_target_unit.id
        AND b.status IN ('awaiting_payment', 'awaiting_confirmation', 'confirmed')
        AND b.stay_range && v_new_range
    ) THEN
      RAISE EXCEPTION 'DATE_CONFLICT: Jadwal baru untuk % bertabrakan dengan pemesanan aktif lain.', v_target_unit.unit_label USING ERRCODE = 'P0001';
    END IF;
  ELSE
    SELECT * INTO v_target_room FROM public.rooms r WHERE r.id = COALESCE(p_new_room_id, v_booking.room_id);
    IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND: Tipe kamar tujuan tidak ditemukan.' USING ERRCODE = 'P0001'; END IF;

    -- Prefer keeping the same physical unit if staying in the same room type and free
    SELECT u.*
    INTO v_target_unit
    FROM public.room_units u
    WHERE u.room_id = v_target_room.id
      AND (u.is_active = true OR u.id = v_booking.room_unit_id)
      AND NOT EXISTS (
        SELECT 1 FROM public.blocked_dates bd
        WHERE bd.blocked_range && v_new_range
          AND (bd.room_unit_id = u.id OR (bd.room_unit_id IS NULL AND (bd.room_id IS NULL OR bd.room_id = v_target_room.id)))
      )
      AND NOT EXISTS (
        SELECT 1 FROM public.bookings b
        WHERE b.id <> p_booking_id
          AND b.room_unit_id = u.id
          AND b.status IN ('awaiting_payment', 'awaiting_confirmation', 'confirmed')
          AND b.stay_range && v_new_range
      )
    ORDER BY (u.id = v_booking.room_unit_id) DESC, u.sort_order ASC, u.unit_number ASC
    LIMIT 1;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'DATE_CONFLICT: Seluruh unit untuk % sudah terisi atau diblokir pada jadwal baru.', v_target_room.name USING ERRCODE = 'P0001';
    END IF;
  END IF;

  v_note_entry := format(
    '[Reschedule %s WIB: %s / %s (%s s.d. %s) -> %s / %s (%s s.d. %s)%s]',
    to_char(now() AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD HH24:MI'),
    v_booking.room_name_snapshot, v_booking.room_unit_label_snapshot, v_booking.check_in, v_booking.check_out,
    v_target_room.name, v_target_unit.unit_label, p_new_check_in, p_new_check_out,
    CASE WHEN NULLIF(btrim(COALESCE(p_reason, '')), '') IS NOT NULL THEN ' — ' || btrim(p_reason) ELSE '' END
  );

  v_new_admin_notes := CASE
    WHEN NULLIF(btrim(COALESCE(v_booking.admin_notes, '')), '') IS NULL THEN v_note_entry
    ELSE v_booking.admin_notes || E'\n' || v_note_entry
  END;

  IF COALESCE(p_recalculate_price, true) THEN
    SELECT * INTO v_pricing FROM private.calculate_stay_pricing(v_target_room.id, p_new_check_in, p_new_check_out, 0, v_booking.extra_charge_amount, v_booking.dp_percentage_snapshot);

    IF v_booking.discount_amount > v_pricing.subtotal_amount THEN
      RAISE EXCEPTION 'VALIDATION_ERROR: Diskon saat ini (Rp %) melebihi subtotal jadwal baru (Rp %). Sesuaikan diskon terlebih dahulu sebelum menjadwalkan ulang.',
        v_booking.discount_amount, v_pricing.subtotal_amount USING ERRCODE = 'P0001';
    END IF;

    UPDATE public.bookings b
    SET
      room_id = v_target_room.id,
      room_name_snapshot = v_target_room.name,
      room_unit_id = v_target_unit.id,
      room_unit_label_snapshot = v_target_unit.unit_label,
      check_in = p_new_check_in, check_out = p_new_check_out, nights_count = v_new_nights,
      price_breakdown = v_pricing.price_breakdown, subtotal_amount = v_pricing.subtotal_amount,
      dp_amount = ROUND(((v_pricing.subtotal_amount - v_booking.discount_amount)::numeric * v_booking.dp_percentage_snapshot::numeric) / 100.0)::bigint,
      admin_notes = v_new_admin_notes
    WHERE b.id = p_booking_id
    RETURNING * INTO v_updated;
  ELSE
    UPDATE public.bookings b
    SET
      room_id = v_target_room.id,
      room_name_snapshot = v_target_room.name,
      room_unit_id = v_target_unit.id,
      room_unit_label_snapshot = v_target_unit.unit_label,
      check_in = p_new_check_in, check_out = p_new_check_out, nights_count = v_new_nights,
      admin_notes = v_new_admin_notes
    WHERE b.id = p_booking_id
    RETURNING * INTO v_updated;
  END IF;

  SELECT COALESCE(SUM(CASE WHEN p.payment_type = 'refund' THEN -p.amount ELSE p.amount END), 0)::bigint
  INTO v_net_paid
  FROM public.payments p
  WHERE p.booking_id = p_booking_id AND p.status = 'verified';

  v_remaining := GREATEST(0, v_updated.total_amount - v_net_paid);
  v_overpaid := GREATEST(0, v_net_paid - v_updated.total_amount);

  RETURN QUERY
  SELECT
    v_updated.id, v_updated.booking_code,
    v_updated.room_id, v_updated.room_name_snapshot,
    v_updated.room_unit_id, v_updated.room_unit_label_snapshot,
    v_updated.check_in, v_updated.check_out, v_updated.nights_count,
    v_updated.subtotal_amount, v_updated.discount_amount, v_updated.extra_charge_amount,
    v_updated.total_amount, v_updated.dp_amount, v_net_paid, v_remaining, v_overpaid;
END;
$$;
REVOKE ALL ON FUNCTION public.reschedule_booking(uuid, date, date, boolean, text, uuid, uuid) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.reschedule_booking(uuid, date, date, boolean, text, uuid, uuid) TO authenticated;

-- 6f. create_blocked_date: supports global, room-type, or single physical room-unit scope
DROP FUNCTION IF EXISTS public.create_blocked_date(date, date, text, uuid);

CREATE OR REPLACE FUNCTION public.create_blocked_date(
  p_start_date date,
  p_end_date date,
  p_reason text,
  p_room_id uuid DEFAULT NULL,
  p_room_unit_id uuid DEFAULT NULL
)
RETURNS TABLE (
  id uuid,
  room_id uuid,
  room_unit_id uuid,
  start_date date,
  end_date date,
  reason text,
  created_by uuid,
  created_at timestamptz
)
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_reason text := NULLIF(btrim(COALESCE(p_reason, '')), '');
  v_room_id uuid := p_room_id;
  v_unit_room_id uuid;
  v_range daterange;
  v_conflict_code text;
  v_blocked public.blocked_dates%ROWTYPE;
BEGIN
  IF NOT private.is_admin() THEN RAISE EXCEPTION 'UNAUTHORIZED: Akses ditolak. Hanya pengelola yang diizinkan.' USING ERRCODE = '42501'; END IF;
  IF p_start_date IS NULL OR p_end_date IS NULL OR p_end_date <= p_start_date THEN RAISE EXCEPTION 'VALIDATION_ERROR: Tanggal selesai blokir harus setelah tanggal mulai.' USING ERRCODE = 'P0001'; END IF;
  IF v_reason IS NULL THEN RAISE EXCEPTION 'VALIDATION_ERROR: Alasan blokir tanggal wajib diisi.' USING ERRCODE = 'P0001'; END IF;

  IF p_room_unit_id IS NOT NULL THEN
    SELECT u.room_id INTO v_unit_room_id FROM public.room_units u WHERE u.id = p_room_unit_id;
    IF v_unit_room_id IS NULL THEN
      RAISE EXCEPTION 'NOT_FOUND: Nomor kamar fisik yang dipilih tidak ditemukan.' USING ERRCODE = 'P0001';
    END IF;
    IF v_room_id IS NOT NULL AND v_room_id <> v_unit_room_id THEN
      RAISE EXCEPTION 'VALIDATION_ERROR: Nomor kamar fisik tidak sesuai dengan tipe kamar yang dipilih.' USING ERRCODE = 'P0001';
    END IF;
    v_room_id := v_unit_room_id;
  ELSIF v_room_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.rooms r WHERE r.id = v_room_id) THEN
    RAISE EXCEPTION 'NOT_FOUND: Tipe kamar yang dipilih tidak ditemukan.' USING ERRCODE = 'P0001';
  END IF;

  PERFORM pg_advisory_xact_lock(72301);
  PERFORM private.expire_stale_holds();

  v_range := daterange(p_start_date, p_end_date, '[)');

  SELECT b.booking_code INTO v_conflict_code
  FROM public.bookings b
  WHERE b.status IN ('awaiting_payment', 'awaiting_confirmation', 'confirmed')
    AND (
      (p_room_unit_id IS NOT NULL AND b.room_unit_id = p_room_unit_id)
      OR (p_room_unit_id IS NULL AND v_room_id IS NOT NULL AND b.room_id = v_room_id)
      OR (p_room_unit_id IS NULL AND v_room_id IS NULL)
    )
    AND b.stay_range && v_range
  LIMIT 1;

  IF v_conflict_code IS NOT NULL THEN
    RAISE EXCEPTION 'DATE_CONFLICT: Tidak dapat memblokir tanggal karena bertabrakan dengan pemesanan aktif (%).', v_conflict_code USING ERRCODE = 'P0001';
  END IF;

  INSERT INTO public.blocked_dates (room_id, room_unit_id, start_date, end_date, reason, created_by)
  VALUES (v_room_id, p_room_unit_id, p_start_date, p_end_date, v_reason, (SELECT auth.uid()))
  RETURNING * INTO v_blocked;

  RETURN QUERY
  SELECT
    v_blocked.id, v_blocked.room_id, v_blocked.room_unit_id,
    v_blocked.start_date, v_blocked.end_date, v_blocked.reason,
    v_blocked.created_by, v_blocked.created_at;
END;
$$;
REVOKE ALL ON FUNCTION public.create_blocked_date(date, date, text, uuid, uuid) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.create_blocked_date(date, date, text, uuid, uuid) TO authenticated;

-- 6g. get_financial_report: denominator based on active physical room units (17 units)
--     and occupied nights counted distinctly per (room_unit_id, night_date)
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
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_period_range daterange;
  v_period_days integer;
  v_active_units integer;
  v_total_unit_nights integer;
  v_verified_inflow bigint;
  v_verified_refund bigint;
  v_booking_count integer;
  v_gross_booking_value bigint;
  v_occupied_nights integer;
  v_occupancy_rate numeric(5,2);
  v_outstanding_balance bigint;
BEGIN
  IF NOT private.is_admin() THEN RAISE EXCEPTION 'UNAUTHORIZED: Akses ditolak. Hanya pengelola yang diizinkan.' USING ERRCODE = '42501'; END IF;
  IF p_start IS NULL OR p_end IS NULL OR p_end < p_start THEN RAISE EXCEPTION 'VALIDATION_ERROR: Rentang tanggal laporan tidak valid.' USING ERRCODE = 'P0001'; END IF;

  v_period_range := daterange(p_start, p_end + 1, '[)');
  v_period_days := (p_end - p_start) + 1;

  SELECT GREATEST(COUNT(*)::integer, 1)
  INTO v_active_units
  FROM public.room_units u
  JOIN public.rooms r ON r.id = u.room_id
  WHERE u.is_active = true
    AND r.is_active = true;

  v_total_unit_nights := v_period_days * v_active_units;

  SELECT
    COALESCE(SUM(p.amount) FILTER (WHERE p.payment_type <> 'refund'), 0)::bigint,
    COALESCE(SUM(p.amount) FILTER (WHERE p.payment_type = 'refund'), 0)::bigint
  INTO v_verified_inflow, v_verified_refund
  FROM public.payments p
  WHERE p.status = 'verified' AND p.payment_date BETWEEN p_start AND p_end;

  SELECT COUNT(*)::integer, COALESCE(SUM(b.total_amount), 0)::bigint
  INTO v_booking_count, v_gross_booking_value
  FROM public.bookings b
  WHERE b.status IN ('confirmed', 'completed') AND b.check_in BETWEEN p_start AND p_end;

  SELECT COUNT(*)::integer
  INTO v_occupied_nights
  FROM (
    SELECT DISTINCT b.room_unit_id, gs::date AS night_date
    FROM public.bookings b
    CROSS JOIN LATERAL generate_series(
      lower(b.stay_range * v_period_range),
      upper(b.stay_range * v_period_range) - 1,
      interval '1 day'
    ) AS gs
    WHERE b.status IN ('confirmed', 'completed')
      AND b.stay_range && v_period_range
  ) occ;

  v_occupancy_rate := LEAST(100.00, ROUND((COALESCE(v_occupied_nights, 0)::numeric / v_total_unit_nights::numeric) * 100.0, 2));

  WITH period_bookings AS (
    SELECT
      b.id, b.total_amount,
      COALESCE((
        SELECT SUM(CASE WHEN p.payment_type = 'refund' THEN -p.amount ELSE p.amount END)
        FROM public.payments p WHERE p.booking_id = b.id AND p.status = 'verified'
      ), 0)::bigint AS net_paid
    FROM public.bookings b
    WHERE b.status IN ('confirmed', 'completed') AND b.check_in BETWEEN p_start AND p_end
  )
  SELECT COALESCE(SUM(GREATEST(0, pb.total_amount - pb.net_paid)), 0)::bigint
  INTO v_outstanding_balance
  FROM period_bookings pb;

  RETURN QUERY
  SELECT
    p_start, p_end, v_total_unit_nights, v_verified_inflow, v_verified_refund,
    (v_verified_inflow - v_verified_refund)::bigint, v_booking_count, v_gross_booking_value,
    COALESCE(v_occupied_nights, 0), v_occupancy_rate, v_outstanding_balance;
END;
$$;
REVOKE ALL ON FUNCTION public.get_financial_report(date, date) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.get_financial_report(date, date) TO authenticated;
