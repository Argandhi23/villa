-- =============================================================================
-- Migration 11: Multi-Room Types (6 Tipe Kamar) & Villa Pondok Rumi Real Data
-- Project: Villa Pondok Rumi
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Table: public.rooms (6 Tipe Kamar Villa Pondok Rumi)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9-]+$'),
  name text NOT NULL,
  short_description text NOT NULL,
  description text NOT NULL,
  weekday_price bigint NOT NULL CHECK (weekday_price >= 0),
  weekend_price bigint NOT NULL CHECK (weekend_price >= 0),
  max_guests smallint NOT NULL DEFAULT 2 CHECK (max_guests BETWEEN 1 AND 20),
  bed_type text NOT NULL DEFAULT 'Double Bed',
  highlights text[] NOT NULL DEFAULT '{}'::text[],
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS rooms_active_sort_idx
  ON public.rooms (sort_order)
  WHERE (is_active = true);

DROP TRIGGER IF EXISTS rooms_set_updated_at ON public.rooms;
CREATE TRIGGER rooms_set_updated_at
  BEFORE UPDATE ON public.rooms
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.rooms ENABLE ROW LEVEL SECURITY;

REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON TABLE public.rooms FROM anon;

DROP POLICY IF EXISTS "anon_select_active_rooms" ON public.rooms;
CREATE POLICY "anon_select_active_rooms"
  ON public.rooms
  FOR SELECT
  TO anon
  USING (is_active = true);

DROP POLICY IF EXISTS "admin_select_rooms" ON public.rooms;
CREATE POLICY "admin_select_rooms"
  ON public.rooms
  FOR SELECT
  TO authenticated
  USING ((SELECT private.is_admin()));

DROP POLICY IF EXISTS "admin_insert_rooms" ON public.rooms;
CREATE POLICY "admin_insert_rooms"
  ON public.rooms
  FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT private.is_admin()));

DROP POLICY IF EXISTS "admin_update_rooms" ON public.rooms;
CREATE POLICY "admin_update_rooms"
  ON public.rooms
  FOR UPDATE
  TO authenticated
  USING ((SELECT private.is_admin()))
  WITH CHECK ((SELECT private.is_admin()));

DROP POLICY IF EXISTS "admin_delete_rooms" ON public.rooms;
CREATE POLICY "admin_delete_rooms"
  ON public.rooms
  FOR DELETE
  TO authenticated
  USING ((SELECT private.is_admin()));

-- -----------------------------------------------------------------------------
-- 2. Seed 6 Tipe Kamar Asli Villa Pondok Rumi (Rp 200.000 - Rp 350.000 / malam)
-- -----------------------------------------------------------------------------
INSERT INTO public.rooms (
  slug,
  name,
  short_description,
  description,
  weekday_price,
  weekend_price,
  max_guests,
  bed_type,
  highlights,
  sort_order,
  is_active
)
VALUES
  (
    'kamar-standard',
    'Kamar Standard',
    'Kamar bersih dan praktis dengan tempat tidur double, TV LED, Wi-Fi/Indihome, dan kamar mandi dalam.',
    'Pilihan hemat yang nyaman untuk beristirahat tenang di Villa Pondok Rumi. Dilengkapi tempat tidur double kayu dengan seprai putih bersih, meja samping dan kursi lipat kayu, TV LED dengan akses Wi-Fi/Indihome, serta kamar mandi dalam bersih lengkap dengan shower dan kloset duduk.',
    200000,
    200000,
    2,
    'Double Bed',
    ARRAY['Double Bed', 'TV LED & Wi-Fi', 'Kamar Mandi Dalam', 'Shower & Kloset Duduk'],
    1,
    true
  ),
  (
    'kamar-superior',
    'Kamar Superior',
    'Interior panel marmer bernuansa LED hangat dengan meja rias cermin bundar, ketel listrik, dan TV LED.',
    'Menghadirkan sentuhan interior modern lewat dinding aksen marmer berpencahayaan LED hangat. Tersedia tempat tidur double, meja rias cermin bundar menghadap akses balkon, TV LED, ketel listrik lengkap dengan air mineral, cangkir, dan kopi/teh, serta kamar mandi dalam shower.',
    225000,
    225000,
    2,
    'Double Bed',
    ARRAY['Dinding Marmer LED', 'TV LED & Wi-Fi', 'Ketel Listrik & Kopi/Teh', 'Meja Rias Cermin'],
    2,
    true
  ),
  (
    'kamar-deluxe',
    'Kamar Deluxe',
    'Kamar lebih lega dengan bangku sofa kayu jati santai di sisi jendela, TV LED, dan ketel listrik.',
    'Dirancang lebih lapang untuk kenyamanan ekstra selama menginap. Dilengkapi tempat tidur double kayu, bangku sofa kayu jati panjang di dekat jendela, meja seduh dengan ketel listrik dan air mineral, TV LED dengan STB, serta kamar mandi dalam bersih berkoset duduk dan rak handuk stainless.',
    250000,
    250000,
    2,
    'Double Bed',
    ARRAY['Bangku Sofa Kayu', 'TV LED & STB', 'Ketel Listrik & Air Mineral', 'Kamar Mandi Kloset Duduk'],
    3,
    true
  ),
  (
    'kamar-executive',
    'Kamar Executive',
    'Kamar modern berpanel kayu dan marmer LED dengan Smart TV (Netflix/YouTube), meja kerja, dan kamar mandi marmer.',
    'Memadukan kehangatan panel kisi kayu dan aksen marmer berlampu LED. Dilengkapi tempat tidur double, meja rias dan meja kerja menyatu dengan rak berlampu, Smart TV dengan aplikasi Netflix, YouTube, Disney+, dan Vidio, ketel listrik lengkap dengan air mineral, serta kamar mandi marmer modern dengan shower, kloset duduk, dan wastafel bercermin.',
    275000,
    275000,
    2,
    'Double Bed',
    ARRAY['Smart TV (Netflix/YouTube)', 'Meja Kerja & Rias LED', 'Kamar Mandi Marmer & Wastafel', 'Ketel Listrik & Kopi/Teh'],
    4,
    true
  ),
  (
    'kamar-suite-view',
    'Kamar Suite View',
    'Kamar tidur lega dengan ruang duduk sofa terpisah dan jendela sudut panorama danau yang terang.',
    'Pilihan ideal untuk tamu yang menginginkan ruang bersantai lebih luas dengan pemandangan perairan yang menyejukkan. Memiliki kamar tidur double dengan dua meja rias, ruang duduk terpisah dengan sofa empuk menghadap jendela besar dan balkon berpemandangan danau, TV LED, ketel listrik lengkap dengan cangkir dan air mineral, serta kamar mandi dalam shower dan kloset duduk.',
    300000,
    300000,
    3,
    'Double Bed + Ruang Sofa',
    ARRAY['Ruang Duduk Sofa Terpisah', 'Panorama Danau & Balkon', '2 Meja Rias', 'Ketel Listrik & TV LED'],
    5,
    true
  ),
  (
    'kamar-premier-view',
    'Kamar Premier View',
    'Tipe terbaik dengan kasur quilted putih, pintu balkon langsung menghadap perairan, dan meja rias cermin LED.',
    'Pengalaman menginap paling istimewa di Villa Pondok Rumi. Menampilkan kasur putih quilted empuk, dinding marmer berpadu panel kisi kayu berlampu LED hangat, meja rias cermin lengkung berlampu, pintu balkon dan jendela lebar yang langsung membuka ke panorama perairan tenang, TV layar lebar, serta perlengkapan seduh kopi/teh lengkap.',
    350000,
    350000,
    2,
    'Queen Bed Quilted',
    ARRAY['Balkon Langsung View Air', 'Interior Marmer & Kayu LED', 'Meja Rias Cermin LED', 'TV Layar Lebar & Ketel'],
    6,
    true
  )
ON CONFLICT (slug) DO UPDATE
SET
  name = EXCLUDED.name,
  short_description = EXCLUDED.short_description,
  description = EXCLUDED.description,
  weekday_price = EXCLUDED.weekday_price,
  weekend_price = EXCLUDED.weekend_price,
  max_guests = EXCLUDED.max_guests,
  bed_type = EXCLUDED.bed_type,
  highlights = EXCLUDED.highlights,
  sort_order = EXCLUDED.sort_order,
  is_active = EXCLUDED.is_active;

-- -----------------------------------------------------------------------------
-- 3. Update villa_gallery: add room_id & seed all 23 real Drive photos
-- -----------------------------------------------------------------------------
ALTER TABLE public.villa_gallery
  ADD COLUMN IF NOT EXISTS room_id uuid REFERENCES public.rooms(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS villa_gallery_room_id_sort_idx
  ON public.villa_gallery (room_id, sort_order);

DELETE FROM public.villa_gallery;

WITH room_map AS (
  SELECT slug, id FROM public.rooms
)
INSERT INTO public.villa_gallery (storage_path, category, caption, alt_text, is_cover, sort_order, room_id)
VALUES
  ('rooms/kamar-premier-view/01.jpg', 'bedroom', 'Kamar Premier View — Kasur putih quilted dengan pintu balkon langsung menghadap panorama perairan.', 'Kamar Premier View Villa Pondok Rumi menghadap balkon dan perairan', true, 1, (SELECT id FROM room_map WHERE slug = 'kamar-premier-view')),
  ('rooms/kamar-premier-view/02.jpg', 'bedroom', 'Kamar Premier View — Dinding marmer dengan TV layar lebar, ketel listrik, dan akses balkon terbuka.', 'Area TV, ketel listrik, dan pintu balkon Kamar Premier View', false, 2, (SELECT id FROM room_map WHERE slug = 'kamar-premier-view')),
  ('rooms/kamar-premier-view/03.jpg', 'bedroom', 'Kamar Premier View — Meja rias kayu dengan cermin lengkung berlampu LED hangat.', 'Meja rias cermin lengkung berlampu LED Kamar Premier View', false, 3, (SELECT id FROM room_map WHERE slug = 'kamar-premier-view')),
  ('rooms/kamar-suite-view/04.jpg', 'living_room', 'Kamar Suite View — Ruang duduk sofa empuk dengan jendela sudut lebar menghadap pemandangan danau.', 'Ruang duduk sofa dan jendela panorama danau Kamar Suite View', false, 4, (SELECT id FROM room_map WHERE slug = 'kamar-suite-view')),
  ('rooms/kamar-suite-view/01.jpg', 'bedroom', 'Kamar Suite View — Tempat tidur double nyaman dengan meja rias putih dan air mineral.', 'Area tempat tidur double Kamar Suite View Villa Pondok Rumi', false, 5, (SELECT id FROM room_map WHERE slug = 'kamar-suite-view')),
  ('rooms/kamar-suite-view/02.jpg', 'bedroom', 'Kamar Suite View — Meja rias kayu klasik bercermin besar dengan kursi ottoman.', 'Meja rias kayu bercermin besar Kamar Suite View', false, 6, (SELECT id FROM room_map WHERE slug = 'kamar-suite-view')),
  ('rooms/kamar-suite-view/03.jpg', 'living_room', 'Kamar Suite View — TV LED terpasang rapi di atas rak kayu minimalis.', 'Fasilitas TV LED Kamar Suite View', false, 7, (SELECT id FROM room_map WHERE slug = 'kamar-suite-view')),
  ('rooms/kamar-suite-view/05.jpg', 'bathroom', 'Kamar Suite View — Kamar mandi dalam bersih dengan shower, dispenser sabun, dan kloset duduk.', 'Kamar mandi dalam shower dan kloset duduk Kamar Suite View', false, 8, (SELECT id FROM room_map WHERE slug = 'kamar-suite-view')),
  ('rooms/kamar-executive/01.jpg', 'bedroom', 'Kamar Executive — Tempat tidur double dengan headboard marmer LED dan meja rias panel kayu.', 'Kamar Executive Villa Pondok Rumi dengan headboard marmer LED', false, 9, (SELECT id FROM room_map WHERE slug = 'kamar-executive')),
  ('rooms/kamar-executive/02.jpg', 'living_room', 'Kamar Executive — Smart TV (Netflix, YouTube, Disney+, Vidio) dengan meja kerja dan ketel listrik.', 'Smart TV, meja kerja, dan rak LED Kamar Executive', false, 10, (SELECT id FROM room_map WHERE slug = 'kamar-executive')),
  ('rooms/kamar-executive/03.jpg', 'bathroom', 'Kamar Executive — Kamar mandi keramik motif marmer dengan shower dan kloset duduk.', 'Kamar mandi marmer shower dan kloset duduk Kamar Executive', false, 11, (SELECT id FROM room_map WHERE slug = 'kamar-executive')),
  ('rooms/kamar-executive/04.jpg', 'bathroom', 'Kamar Executive — Wastafel modern dan cermin dinding bersih.', 'Wastafel dan cermin kamar mandi Kamar Executive', false, 12, (SELECT id FROM room_map WHERE slug = 'kamar-executive')),
  ('rooms/kamar-deluxe/01.jpg', 'bedroom', 'Kamar Deluxe — Kamar lega dengan tempat tidur double dan bangku sofa kayu jati.', 'Kamar Deluxe Villa Pondok Rumi dengan double bed dan bangku kayu', false, 13, (SELECT id FROM room_map WHERE slug = 'kamar-deluxe')),
  ('rooms/kamar-deluxe/02.jpg', 'living_room', 'Kamar Deluxe — Area duduk bangku kayu di tepi jendela dengan ketel listrik dan air mineral.', 'Bangku sofa kayu dan meja ketel listrik Kamar Deluxe', false, 14, (SELECT id FROM room_map WHERE slug = 'kamar-deluxe')),
  ('rooms/kamar-deluxe/03.jpg', 'living_room', 'Kamar Deluxe — TV LED dengan perangkat STB pada rak dinding minimalis.', 'TV LED dan rak dinding Kamar Deluxe', false, 15, (SELECT id FROM room_map WHERE slug = 'kamar-deluxe')),
  ('rooms/kamar-deluxe/04.jpg', 'bathroom', 'Kamar Deluxe — Kamar mandi bersih keramik putih dengan kloset duduk dan rak handuk stainless.', 'Kamar mandi kloset duduk dan rak handuk Kamar Deluxe', false, 16, (SELECT id FROM room_map WHERE slug = 'kamar-deluxe')),
  ('rooms/kamar-superior/01.jpg', 'bedroom', 'Kamar Superior — Tempat tidur double dengan dinding aksen marmer dan pencahayaan LED hangat.', 'Kamar Superior Villa Pondok Rumi beraksen dinding marmer LED', false, 17, (SELECT id FROM room_map WHERE slug = 'kamar-superior')),
  ('rooms/kamar-superior/02.jpg', 'living_room', 'Kamar Superior — TV LED berbingkai kayu dengan ketel listrik, cangkir, air mineral, dan teh/kopi.', 'TV LED dan perlengkapan seduh kopi teh Kamar Superior', false, 18, (SELECT id FROM room_map WHERE slug = 'kamar-superior')),
  ('rooms/kamar-superior/03.jpg', 'bedroom', 'Kamar Superior — Meja rias cermin bundar dengan handuk Rumi dan pemandangan balkon hijau.', 'Meja rias cermin bundar dan handuk Rumi di Kamar Superior', false, 19, (SELECT id FROM room_map WHERE slug = 'kamar-superior')),
  ('rooms/kamar-superior/04.jpg', 'bathroom', 'Kamar Superior — Kamar mandi dalam bersih dengan shower dan dispenser sabun.', 'Kamar mandi dalam shower Kamar Superior', false, 20, (SELECT id FROM room_map WHERE slug = 'kamar-superior')),
  ('rooms/kamar-standard/01.jpg', 'bedroom', 'Kamar Standard — Tempat tidur double kayu rapi dengan meja samping dan kursi lipat.', 'Kamar Standard Villa Pondok Rumi dengan tempat tidur double', false, 21, (SELECT id FROM room_map WHERE slug = 'kamar-standard')),
  ('rooms/kamar-standard/02.jpg', 'bathroom', 'Kamar Standard — Kamar mandi dalam bersih dengan shower, dispenser sabun, dan kloset duduk.', 'Kamar mandi dalam shower dan kloset duduk Kamar Standard', false, 22, (SELECT id FROM room_map WHERE slug = 'kamar-standard')),
  ('rooms/kamar-standard/03.jpg', 'living_room', 'Kamar Standard — Fasilitas TV LED dan jaringan Wi-Fi/Indihome di dalam kamar.', 'Fasilitas TV LED dan Wi-Fi Indihome Kamar Standard', false, 23, (SELECT id FROM room_map WHERE slug = 'kamar-standard'));

-- -----------------------------------------------------------------------------
-- 4. Update villa_settings & villa_facilities for Villa Pondok Rumi
-- -----------------------------------------------------------------------------
UPDATE public.villa_settings
SET
  name = 'Villa Pondok Rumi',
  tagline = 'Penginapan tenang dengan 6 pilihan kamar nyaman dan panorama perairan, mulai Rp 200.000 per malam.',
  short_description = 'Villa Pondok Rumi menghadirkan 6 pilihan tipe kamar terawat mulai dari Kamar Standard hingga Premier View berpemandangan perairan, lengkap dengan Wi-Fi, TV LED/Smart TV, dan kamar mandi dalam.',
  full_description = E'Villa Pondok Rumi adalah pilihan tempat istirahat yang bersih, rapi, dan hangat bagi wisatawan keluarga, pasangan, maupun perjalanan kerja.\n\nTersedia 6 pilihan tipe kamar sesuai kebutuhan dan anggaran Anda—mulai dari Kamar Standard (Rp 200.000/malam) yang praktis, Kamar Superior & Deluxe yang lebih lapang, Kamar Executive berfasilitas Smart TV, hingga Kamar Suite View dan Premier View dengan balkon menghadap panorama danau yang menyejukkan.\n\nSetiap pemesanan diproses transparan secara daring dengan rincian biaya per malam yang jelas, kalender ketersediaan real-time per tipe kamar, serta konfirmasi langsung bersama pengelola.',
  max_guests = 13,
  bedrooms = 6,
  bathrooms = 6,
  weekday_price = 200000,
  weekend_price = 200000,
  bank_account_holder = 'Pengelola Villa Pondok Rumi',
  contact_email = 'halo@villapondokrumi.id',
  instagram_handle = '@villapondokrumi',
  booking_policy = E'1. Jam check-in mulai pukul 14:00 WIB dan check-out maksimal pukul 12:00 WIB.\n2. Pemesanan online menahan ketersediaan kamar pilihan selama 24 jam hingga bukti transfer DP diunggah.\n3. Minimal uang muka (DP) sebesar 50% dari total biaya menginap untuk mengonfirmasi reservasi.\n4. Dilarang merokok di dalam kamar demi kenyamanan bersama.\n5. Mohon menjaga ketenangan lingkungan dan menggunakan air secara bijak.',
  cancellation_policy = E'1. Perubahan jadwal (reschedule) dapat diajukan maksimal H-3 sebelum check-in selama kamar pilihan masih tersedia.\n2. Pembatalan pemesanan sebelum H-7 dapat didiskusikan bersama pengelola untuk penyesuaian jadwal.\n3. Pembatalan mendadak kurang dari 3 hari sebelum check-in menyebabkan DP hangus kecuali atas pertimbangan khusus pengelola.'
WHERE id = 1;

DELETE FROM public.villa_facilities;

INSERT INTO public.villa_facilities (name, description, icon_name, is_featured, sort_order, is_active)
VALUES
  ('Wi-Fi / Indihome', 'Koneksi internet Wi-Fi tersedia di area kamar untuk bekerja santai maupun hiburan.', 'wifi', true, 1, true),
  ('TV LED & Smart TV', 'TV LED di seluruh tipe kamar, dilengkapi Smart TV (Netflix, YouTube, Vidio) pada tipe Executive & Premier.', 'tv', true, 2, true),
  ('Balkon Panorama Perairan', 'Pintu balkon dan jendela lebar menghadap pemandangan danau/perairan di tipe Suite View & Premier View.', 'mountain', true, 3, true),
  ('Ketel Listrik & Kopi/Teh', 'Ketel pemanas air, air mineral botol, cangkir, serta teh & kopi pada tipe Superior hingga Premier.', 'coffee', true, 4, true),
  ('Kamar Mandi Dalam & Shower', 'Setiap tipe kamar dilengkapi kamar mandi privat bersih dengan shower dan perlengkapan mandi.', 'bath', true, 5, true),
  ('Meja Rias & Area Kerja', 'Meja rias bercermin dan area meja kerja tertata rapi dengan pencahayaan nyaman.', 'sparkles', true, 6, true),
  ('Ruang Duduk & Sofa', 'Bangku kayu jati pada tipe Deluxe dan ruang duduk sofa terpisah pada tipe Suite View.', 'sofa', false, 7, true),
  ('Kamar Bebas Asap Rokok', 'Seluruh area kamar dijaga tetap bersih, segar, dan bebas asap rokok.', 'shield', false, 8, true);

-- -----------------------------------------------------------------------------
-- 5. Multi-room columns & per-room GiST constraint on bookings
-- -----------------------------------------------------------------------------
ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS room_id uuid REFERENCES public.rooms(id) ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS room_name_snapshot text NOT NULL DEFAULT '';

UPDATE public.bookings b
SET
  room_id = r.id,
  room_name_snapshot = r.name
FROM public.rooms r
WHERE r.slug = 'kamar-standard'
  AND b.room_id IS NULL;

UPDATE public.bookings b
SET room_name_snapshot = r.name
FROM public.rooms r
WHERE b.room_id = r.id
  AND (b.room_name_snapshot IS NULL OR btrim(b.room_name_snapshot) = '');

ALTER TABLE public.bookings
  ALTER COLUMN room_id SET NOT NULL;

ALTER TABLE public.bookings
  DROP CONSTRAINT IF EXISTS bookings_no_overlap;

ALTER TABLE public.bookings
  DROP CONSTRAINT IF EXISTS bookings_no_overlap_per_room;

ALTER TABLE public.bookings
  ADD CONSTRAINT bookings_no_overlap_per_room
  EXCLUDE USING gist (room_id WITH =, stay_range WITH &&)
  WHERE (status IN ('awaiting_payment', 'awaiting_confirmation', 'confirmed'));

CREATE INDEX IF NOT EXISTS bookings_room_id_check_in_idx
  ON public.bookings (room_id, check_in);

-- -----------------------------------------------------------------------------
-- 6. Multi-room support on blocked_dates (room_id NULL = semua kamar)
-- -----------------------------------------------------------------------------
ALTER TABLE public.blocked_dates
  ADD COLUMN IF NOT EXISTS room_id uuid REFERENCES public.rooms(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS blocked_dates_room_id_idx
  ON public.blocked_dates (room_id);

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
    AND (NEW.room_id IS NULL OR b.room_id = NEW.room_id)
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
  BEFORE INSERT OR UPDATE OF start_date, end_date, room_id ON public.blocked_dates
  FOR EACH ROW
  EXECUTE FUNCTION private.guard_blocked_dates_overlap();

-- -----------------------------------------------------------------------------
-- 7. Multi-room support on special_rates (room_id NULL = berlaku semua kamar)
-- -----------------------------------------------------------------------------
ALTER TABLE public.special_rates
  ADD COLUMN IF NOT EXISTS id uuid NOT NULL DEFAULT gen_random_uuid(),
  ADD COLUMN IF NOT EXISTS room_id uuid REFERENCES public.rooms(id) ON DELETE CASCADE;

ALTER TABLE public.special_rates
  DROP CONSTRAINT IF EXISTS special_rates_pkey;

ALTER TABLE public.special_rates
  ADD PRIMARY KEY (id);

CREATE UNIQUE INDEX IF NOT EXISTS special_rates_global_date_uidx
  ON public.special_rates (rate_date)
  WHERE (room_id IS NULL);

CREATE UNIQUE INDEX IF NOT EXISTS special_rates_room_date_uidx
  ON public.special_rates (room_id, rate_date)
  WHERE (room_id IS NOT NULL);

CREATE INDEX IF NOT EXISTS special_rates_room_id_date_idx
  ON public.special_rates (room_id, rate_date);

-- -----------------------------------------------------------------------------
-- 8. Updated Atomic RPCs (Multi-Room Aware + Strict RLS / Security Invariants)
-- -----------------------------------------------------------------------------
DROP FUNCTION IF EXISTS private.calculate_stay_pricing(date, date, bigint, bigint, smallint);
DROP FUNCTION IF EXISTS public.get_public_availability(date, date);
DROP FUNCTION IF EXISTS public.create_guest_booking(date, date, text, text, text, smallint, text, text);
DROP FUNCTION IF EXISTS public.create_admin_booking(
  date, date, text, text, text, smallint, text,
  bigint, text, bigint, text, public.booking_status, text,
  bigint, public.payment_type, text, date
);
DROP FUNCTION IF EXISTS public.reschedule_booking(uuid, date, date, boolean, text);
DROP FUNCTION IF EXISTS public.create_blocked_date(date, date, text);

CREATE OR REPLACE FUNCTION private.calculate_stay_pricing(
  p_room_id uuid,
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
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_settings public.villa_settings%ROWTYPE;
  v_room public.rooms%ROWTYPE;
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

  SELECT * INTO v_settings FROM public.villa_settings vs WHERE vs.id = 1;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'INTERNAL_ERROR: Pengaturan villa belum tersedia.' USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_room FROM public.rooms r WHERE r.id = p_room_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Tipe kamar yang dipilih tidak ditemukan.' USING ERRCODE = 'P0001';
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
        WHEN sr_room.id IS NOT NULL OR sr_global.id IS NOT NULL THEN 'special'
        WHEN v_room.weekend_price <> v_room.weekday_price
             AND EXTRACT(DOW FROM n.night_date)::smallint = ANY(v_settings.weekend_nights) THEN 'weekend'
        ELSE 'weekday'
      END AS rate_type,
      CASE
        WHEN sr_room.id IS NOT NULL THEN sr_room.label
        WHEN sr_global.id IS NOT NULL THEN sr_global.label
        WHEN v_room.weekend_price <> v_room.weekday_price
             AND EXTRACT(DOW FROM n.night_date)::smallint = ANY(v_settings.weekend_nights) THEN 'Tarif Akhir Pekan'
        ELSE 'Tarif Reguler'
      END AS label,
      CASE
        WHEN sr_room.id IS NOT NULL THEN sr_room.nightly_price
        WHEN sr_global.id IS NOT NULL THEN sr_global.nightly_price
        WHEN EXTRACT(DOW FROM n.night_date)::smallint = ANY(v_settings.weekend_nights) THEN v_room.weekend_price
        ELSE v_room.weekday_price
      END AS price
    FROM nights n
    LEFT JOIN public.special_rates sr_room
      ON sr_room.rate_date = n.night_date AND sr_room.room_id = v_room.id
    LEFT JOIN public.special_rates sr_global
      ON sr_global.rate_date = n.night_date AND sr_global.room_id IS NULL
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
    RAISE EXCEPTION 'VALIDATION_ERROR: Diskon tidak boleh negatif dan tidak boleh melebihi subtotal malam.' USING ERRCODE = 'P0001';
  END IF;
  IF v_extra < 0 THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Biaya tambahan tidak boleh bernilai negatif.' USING ERRCODE = 'P0001';
  END IF;

  v_dp_pct := COALESCE(p_dp_percentage_override, v_settings.dp_percentage);
  IF v_dp_pct < 10 OR v_dp_pct > 100 THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Persentase DP harus antara 10 hingga 100.' USING ERRCODE = 'P0001';
  END IF;

  v_dp_amount := ROUND(((v_subtotal - v_discount)::numeric * v_dp_pct::numeric) / 100.0)::bigint;

  RETURN QUERY
  SELECT
    v_nights, v_breakdown, v_subtotal, v_discount, v_extra,
    (v_subtotal - v_discount + v_extra)::bigint, v_dp_pct, v_dp_amount;
END;
$$;
REVOKE ALL ON FUNCTION private.calculate_stay_pricing(uuid, date, date, bigint, bigint, smallint) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.calculate_stay_pricing(uuid, date, date, bigint, bigint, smallint) TO authenticated, service_role;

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

  RETURN QUERY
  WITH booked_days AS (
    SELECT gs::date AS d, 'booked'::text AS r_type, 1 AS priority
    FROM public.bookings b
    CROSS JOIN LATERAL generate_series(
      GREATEST(v_from, lower(b.stay_range)),
      LEAST(v_to, upper(b.stay_range) - 1),
      interval '1 day'
    ) AS gs
    WHERE b.room_id = v_target_room_id
      AND b.status IN ('awaiting_payment', 'awaiting_confirmation', 'confirmed')
      AND b.stay_range && v_window
  ),
  blocked_days AS (
    SELECT gs::date AS d, 'blocked'::text AS r_type, 2 AS priority
    FROM public.blocked_dates bd
    CROSS JOIN LATERAL generate_series(
      GREATEST(v_from, lower(bd.blocked_range)),
      LEAST(v_to, upper(bd.blocked_range) - 1),
      interval '1 day'
    ) AS gs
    WHERE (bd.room_id IS NULL OR bd.room_id = v_target_room_id)
      AND bd.blocked_range && v_window
  ),
  combined AS (
    SELECT d, r_type, priority FROM booked_days
    UNION ALL
    SELECT d, r_type, priority FROM blocked_days
  )
  SELECT DISTINCT ON (c.d) c.d AS unavailable_date, c.r_type AS reason_type
  FROM combined c
  ORDER BY c.d ASC, c.priority ASC;
END;
$$;
REVOKE ALL ON FUNCTION public.get_public_availability(date, date, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_availability(date, date, uuid) TO anon, authenticated, service_role;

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
    SELECT r.id AS rid FROM public.rooms r WHERE r.is_active = true
  ),
  booked_days AS (
    SELECT b.room_id AS rid, gs::date AS d, 'booked'::text AS r_type, 1 AS priority
    FROM public.bookings b
    JOIN active_rooms ar ON ar.rid = b.room_id
    CROSS JOIN LATERAL generate_series(
      GREATEST(v_from, lower(b.stay_range)),
      LEAST(v_to, upper(b.stay_range) - 1),
      interval '1 day'
    ) AS gs
    WHERE b.status IN ('awaiting_payment', 'awaiting_confirmation', 'confirmed')
      AND b.stay_range && v_window
  ),
  blocked_days AS (
    SELECT ar.rid AS rid, gs::date AS d, 'blocked'::text AS r_type, 2 AS priority
    FROM public.blocked_dates bd
    JOIN active_rooms ar ON bd.room_id IS NULL OR bd.room_id = ar.rid
    CROSS JOIN LATERAL generate_series(
      GREATEST(v_from, lower(bd.blocked_range)),
      LEAST(v_to, upper(bd.blocked_range) - 1),
      interval '1 day'
    ) AS gs
    WHERE bd.blocked_range && v_window
  ),
  combined AS (
    SELECT rid, d, r_type, priority FROM booked_days
    UNION ALL
    SELECT rid, d, r_type, priority FROM blocked_days
  )
  SELECT DISTINCT ON (c.rid, c.d)
    c.rid AS room_id, c.d AS unavailable_date, c.r_type AS reason_type
  FROM combined c
  ORDER BY c.rid ASC, c.d ASC, c.priority ASC;
END;
$$;
REVOKE ALL ON FUNCTION public.get_all_rooms_public_availability(date, date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_all_rooms_public_availability(date, date) TO anon, authenticated, service_role;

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

  IF EXISTS (SELECT 1 FROM public.blocked_dates bd WHERE (bd.room_id IS NULL OR bd.room_id = v_room.id) AND bd.blocked_range && v_stay_range) THEN
    RAISE EXCEPTION 'DATE_CONFLICT: Maaf, sebagian tanggal untuk % sedang tidak tersedia untuk dipesan.', v_room.name USING ERRCODE = 'P0001';
  END IF;
  IF EXISTS (SELECT 1 FROM public.bookings b WHERE b.room_id = v_room.id AND b.status IN ('awaiting_payment', 'awaiting_confirmation', 'confirmed') AND b.stay_range && v_stay_range) THEN
    RAISE EXCEPTION 'DATE_CONFLICT: Maaf, tanggal untuk % baru saja dipesan tamu lain. Silakan pilih tanggal atau tipe kamar lain.', v_room.name USING ERRCODE = 'P0001';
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
    guest_name, guest_whatsapp, guest_email,
    check_in, check_out, nights_count, guest_count, special_requests,
    status, source, hold_expires_at, requester_ip_hash,
    price_breakdown, subtotal_amount, discount_amount, extra_charge_amount,
    dp_percentage_snapshot, dp_amount
  )
  VALUES (
    v_booking_code, v_customer_id, v_room.id, v_room.name,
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
    v_booking.check_in, v_booking.check_out, v_booking.nights_count, v_booking.guest_count,
    v_booking.status, v_booking.hold_expires_at, v_booking.price_breakdown,
    v_booking.subtotal_amount, v_booking.discount_amount, v_booking.extra_charge_amount,
    v_booking.total_amount, v_booking.dp_percentage_snapshot, v_booking.dp_amount, v_booking.created_at;
END;
$$;
REVOKE ALL ON FUNCTION public.create_guest_booking(date, date, text, text, text, smallint, text, text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_guest_booking(date, date, text, text, text, smallint, text, text, uuid) TO service_role;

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
  p_room_id uuid DEFAULT NULL
)
RETURNS TABLE (
  id uuid,
  booking_code text,
  customer_id uuid,
  room_id uuid,
  room_name_snapshot text,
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

  IF p_room_id IS NOT NULL THEN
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

  IF EXISTS (SELECT 1 FROM public.blocked_dates bd WHERE (bd.room_id IS NULL OR bd.room_id = v_room.id) AND bd.blocked_range && v_stay_range) THEN
    RAISE EXCEPTION 'DATE_CONFLICT: Rentang tanggal untuk % bertabrakan dengan jadwal blokir.', v_room.name USING ERRCODE = 'P0001';
  END IF;
  IF EXISTS (SELECT 1 FROM public.bookings b WHERE b.room_id = v_room.id AND b.status IN ('awaiting_payment', 'awaiting_confirmation', 'confirmed') AND b.stay_range && v_stay_range) THEN
    RAISE EXCEPTION 'DATE_CONFLICT: Rentang tanggal untuk % bertabrakan dengan pemesanan aktif lain.', v_room.name USING ERRCODE = 'P0001';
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
    guest_name, guest_whatsapp, guest_email,
    check_in, check_out, nights_count, guest_count, special_requests,
    status, source, hold_expires_at,
    price_breakdown, subtotal_amount, discount_amount, discount_reason,
    extra_charge_amount, extra_charge_note, dp_percentage_snapshot, dp_amount,
    admin_notes, confirmed_at
  )
  VALUES (
    v_booking_code, v_customer_id, v_room.id, v_room.name,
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
    v_booking.check_in, v_booking.check_out, v_booking.nights_count, v_booking.status,
    v_booking.hold_expires_at, v_booking.subtotal_amount, v_booking.discount_amount,
    v_booking.extra_charge_amount, v_booking.total_amount, v_booking.dp_percentage_snapshot,
    v_booking.dp_amount, v_payment_id;
END;
$$;
REVOKE ALL ON FUNCTION public.create_admin_booking(
  date, date, text, text, text, smallint, text,
  bigint, text, bigint, text, public.booking_status, text,
  bigint, public.payment_type, text, date, uuid
) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.create_admin_booking(
  date, date, text, text, text, smallint, text,
  bigint, text, bigint, text, public.booking_status, text,
  bigint, public.payment_type, text, date, uuid
) TO authenticated;

CREATE OR REPLACE FUNCTION public.reschedule_booking(
  p_booking_id uuid,
  p_new_check_in date,
  p_new_check_out date,
  p_recalculate_price boolean DEFAULT true,
  p_reason text DEFAULT NULL,
  p_new_room_id uuid DEFAULT NULL
)
RETURNS TABLE (
  booking_id uuid,
  booking_code text,
  room_id uuid,
  room_name_snapshot text,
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

  SELECT * INTO v_target_room FROM public.rooms r WHERE r.id = COALESCE(p_new_room_id, v_booking.room_id);
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND: Tipe kamar tujuan tidak ditemukan.' USING ERRCODE = 'P0001'; END IF;

  v_new_range := daterange(p_new_check_in, p_new_check_out, '[)');
  v_new_nights := (p_new_check_out - p_new_check_in);

  IF EXISTS (SELECT 1 FROM public.blocked_dates bd WHERE (bd.room_id IS NULL OR bd.room_id = v_target_room.id) AND bd.blocked_range && v_new_range) THEN
    RAISE EXCEPTION 'DATE_CONFLICT: Jadwal baru untuk % bertabrakan dengan tanggal yang diblokir pengelola.', v_target_room.name USING ERRCODE = 'P0001';
  END IF;
  IF EXISTS (SELECT 1 FROM public.bookings b WHERE b.id <> p_booking_id AND b.room_id = v_target_room.id AND b.status IN ('awaiting_payment', 'awaiting_confirmation', 'confirmed') AND b.stay_range && v_new_range) THEN
    RAISE EXCEPTION 'DATE_CONFLICT: Jadwal baru untuk % bertabrakan dengan pemesanan aktif lain.', v_target_room.name USING ERRCODE = 'P0001';
  END IF;

  v_note_entry := format(
    '[Reschedule %s WIB: %s (%s s.d. %s) -> %s (%s s.d. %s)%s]',
    to_char(now() AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD HH24:MI'),
    v_booking.room_name_snapshot, v_booking.check_in, v_booking.check_out,
    v_target_room.name, p_new_check_in, p_new_check_out,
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
      room_id = v_target_room.id, room_name_snapshot = v_target_room.name,
      check_in = p_new_check_in, check_out = p_new_check_out, nights_count = v_new_nights,
      price_breakdown = v_pricing.price_breakdown, subtotal_amount = v_pricing.subtotal_amount,
      dp_amount = ROUND(((v_pricing.subtotal_amount - v_booking.discount_amount)::numeric * v_booking.dp_percentage_snapshot::numeric) / 100.0)::bigint,
      admin_notes = v_new_admin_notes
    WHERE b.id = p_booking_id
    RETURNING * INTO v_updated;
  ELSE
    UPDATE public.bookings b
    SET
      room_id = v_target_room.id, room_name_snapshot = v_target_room.name,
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
    v_updated.id, v_updated.booking_code, v_updated.room_id, v_updated.room_name_snapshot,
    v_updated.check_in, v_updated.check_out, v_updated.nights_count,
    v_updated.subtotal_amount, v_updated.discount_amount, v_updated.extra_charge_amount,
    v_updated.total_amount, v_updated.dp_amount, v_net_paid, v_remaining, v_overpaid;
END;
$$;
REVOKE ALL ON FUNCTION public.reschedule_booking(uuid, date, date, boolean, text, uuid) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.reschedule_booking(uuid, date, date, boolean, text, uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.create_blocked_date(
  p_start_date date,
  p_end_date date,
  p_reason text,
  p_room_id uuid DEFAULT NULL
)
RETURNS TABLE (
  id uuid,
  room_id uuid,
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
  v_range daterange;
  v_conflict_code text;
  v_blocked public.blocked_dates%ROWTYPE;
BEGIN
  IF NOT private.is_admin() THEN RAISE EXCEPTION 'UNAUTHORIZED: Akses ditolak. Hanya pengelola yang diizinkan.' USING ERRCODE = '42501'; END IF;
  IF p_start_date IS NULL OR p_end_date IS NULL OR p_end_date <= p_start_date THEN RAISE EXCEPTION 'VALIDATION_ERROR: Tanggal selesai blokir harus setelah tanggal mulai.' USING ERRCODE = 'P0001'; END IF;
  IF v_reason IS NULL THEN RAISE EXCEPTION 'VALIDATION_ERROR: Alasan blokir tanggal wajib diisi.' USING ERRCODE = 'P0001'; END IF;
  IF p_room_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.rooms r WHERE r.id = p_room_id) THEN RAISE EXCEPTION 'NOT_FOUND: Tipe kamar yang dipilih tidak ditemukan.' USING ERRCODE = 'P0001'; END IF;

  PERFORM pg_advisory_xact_lock(72301);
  PERFORM private.expire_stale_holds();

  v_range := daterange(p_start_date, p_end_date, '[)');

  SELECT b.booking_code INTO v_conflict_code
  FROM public.bookings b
  WHERE b.status IN ('awaiting_payment', 'awaiting_confirmation', 'confirmed')
    AND (p_room_id IS NULL OR b.room_id = p_room_id)
    AND b.stay_range && v_range
  LIMIT 1;

  IF v_conflict_code IS NOT NULL THEN
    RAISE EXCEPTION 'DATE_CONFLICT: Tidak dapat memblokir tanggal karena bertabrakan dengan pemesanan aktif (%).', v_conflict_code USING ERRCODE = 'P0001';
  END IF;

  INSERT INTO public.blocked_dates (room_id, start_date, end_date, reason, created_by)
  VALUES (p_room_id, p_start_date, p_end_date, v_reason, (SELECT auth.uid()))
  RETURNING * INTO v_blocked;

  RETURN QUERY
  SELECT v_blocked.id, v_blocked.room_id, v_blocked.start_date, v_blocked.end_date, v_blocked.reason, v_blocked.created_by, v_blocked.created_at;
END;
$$;
REVOKE ALL ON FUNCTION public.create_blocked_date(date, date, text, uuid) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.create_blocked_date(date, date, text, uuid) TO authenticated;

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
  v_active_rooms integer;
  v_total_room_nights integer;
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

  SELECT GREATEST(COUNT(*)::integer, 1) INTO v_active_rooms FROM public.rooms r WHERE r.is_active = true;
  v_total_room_nights := v_period_days * v_active_rooms;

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
    SELECT DISTINCT b.room_id, gs::date AS night_date
    FROM public.bookings b
    CROSS JOIN LATERAL generate_series(
      lower(b.stay_range * v_period_range),
      upper(b.stay_range * v_period_range) - 1,
      interval '1 day'
    ) AS gs
    WHERE b.status IN ('confirmed', 'completed')
      AND b.stay_range && v_period_range
  ) occ;

  v_occupancy_rate := LEAST(100.00, ROUND((COALESCE(v_occupied_nights, 0)::numeric / v_total_room_nights::numeric) * 100.0, 2));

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
    p_start, p_end, v_total_room_nights, v_verified_inflow, v_verified_refund,
    (v_verified_inflow - v_verified_refund)::bigint, v_booking_count, v_gross_booking_value,
    COALESCE(v_occupied_nights, 0), v_occupancy_rate, v_outstanding_balance;
END;
$$;
REVOKE ALL ON FUNCTION public.get_financial_report(date, date) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.get_financial_report(date, date) TO authenticated;
