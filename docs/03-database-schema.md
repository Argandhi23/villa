# 03 — Database Schema, RLS, RPC & Seed Blueprint: Villa

**Database:** PostgreSQL (Supabase Cloud)  
**Konvensi:** Semua tabel berada di schema `public` dengan **Row Level Security (RLS) wajib aktif**. Helper internal berada di schema non-exposed `private`. Tidak ada `auth.role()`, tidak ada otorisasi via `user_metadata`, dan tidak ada akses `anon` ke tabel PII.

---

## 1. Entity-Relationship Diagram (ERD)

```mermaid
erDiagram
  villa_settings {
    smallint id PK
    text name
    bigint weekday_price
    bigint weekend_price
    smallint[] weekend_nights
    smallint dp_percentage
    smallint hold_hours
    text bank_name
    text bank_account_number
    text whatsapp_number
  }

  villa_facilities {
    uuid id PK
    text name
    text icon_name
    boolean is_featured
    integer sort_order
    boolean is_active
  }

  villa_gallery {
    uuid id PK
    text storage_path
    text category
    text alt_text
    boolean is_cover
    integer sort_order
  }

  special_rates {
    date rate_date PK
    bigint nightly_price
    text label
  }

  blocked_dates {
    uuid id PK
    date start_date
    date end_date
    daterange blocked_range
    text reason
  }

  customers {
    uuid id PK
    text full_name
    text whatsapp_number UK
    text email
    text address
    text internal_notes
  }

  bookings {
    uuid id PK
    text booking_code UK
    uuid customer_id FK
    date check_in
    date check_out
    daterange stay_range
    integer guest_count
    booking_status status
    timestamptz hold_expires_at
    bigint subtotal_amount
    bigint discount_amount
    bigint extra_charge_amount
    bigint total_amount
    bigint dp_amount
  }

  payments {
    uuid id PK
    uuid booking_id FK
    payment_type payment_type
    payment_status status
    bigint amount
    text payment_method
    date payment_date
    text proof_path
  }

  admin_users {
    uuid user_id PK
    text full_name
    timestamptz created_at
  }

  rate_limit_events {
    bigint id PK
    text action_key
    text actor_hash
    timestamptz created_at
  }

  customers ||--o{ bookings : "memiliki"
  bookings ||--o{ payments : "mencatat"
```

---

## 2. Extensions, Schemas & Enums

```sql
-- Extensions
CREATE EXTENSION IF NOT EXISTS btree_gist;
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS pg_cron;

-- Non-exposed schema for internal security helpers
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC;
GRANT USAGE ON SCHEMA private TO authenticated, service_role;

-- Enums
CREATE TYPE public.booking_status AS ENUM (
  'awaiting_payment',
  'awaiting_confirmation',
  'confirmed',
  'completed',
  'cancelled',
  'expired'
);

CREATE TYPE public.payment_type AS ENUM (
  'dp',
  'pelunasan',
  'tambahan',
  'refund'
);

CREATE TYPE public.payment_status AS ENUM (
  'pending_verification',
  'verified',
  'rejected'
);

CREATE TYPE public.gallery_category AS ENUM (
  'exterior',
  'living_room',
  'bedroom',
  'pool',
  'kitchen',
  'bathroom',
  'other'
);
```

---

## 3. Table DDL Blueprint (10 Tabel)

```sql
-- Helper trigger for updated_at
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

-- 1. Admin Users (Single Role)
CREATE TABLE public.admin_users (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Security helper in non-exposed schema
CREATE OR REPLACE FUNCTION private.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_users
    WHERE user_id = (SELECT auth.uid())
  );
$$;
REVOKE ALL ON FUNCTION private.is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.is_admin() TO authenticated, service_role;

-- 2. Villa Settings (Singleton row id = 1)
CREATE TABLE public.villa_settings (
  id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  name text NOT NULL,
  tagline text NOT NULL,
  short_description text NOT NULL,
  full_description text NOT NULL,
  address text NOT NULL,
  maps_url text,
  max_guests smallint NOT NULL CHECK (max_guests BETWEEN 1 AND 50),
  bedrooms smallint NOT NULL CHECK (bedrooms >= 1),
  bathrooms smallint NOT NULL CHECK (bathrooms >= 1),
  check_in_time text NOT NULL DEFAULT '14:00',
  check_out_time text NOT NULL DEFAULT '12:00',
  timezone text NOT NULL DEFAULT 'Asia/Jakarta',
  weekday_price bigint NOT NULL CHECK (weekday_price >= 0),
  weekend_price bigint NOT NULL CHECK (weekend_price >= 0),
  weekend_nights smallint[] NOT NULL DEFAULT '{5,6}', -- 0=Min .. 6=Sab (default Jumat & Sabtu)
  dp_percentage smallint NOT NULL DEFAULT 50 CHECK (dp_percentage BETWEEN 10 AND 100),
  hold_hours smallint NOT NULL DEFAULT 24 CHECK (hold_hours BETWEEN 1 AND 168),
  max_nights_online smallint NOT NULL DEFAULT 30 CHECK (max_nights_online BETWEEN 1 AND 90),
  bank_name text NOT NULL,
  bank_account_number text NOT NULL,
  bank_account_holder text NOT NULL,
  payment_notes text,
  whatsapp_number text NOT NULL CHECK (whatsapp_number ~ '^628[0-9]{7,12}$'),
  contact_email text,
  instagram_handle text,
  booking_policy text NOT NULL,
  cancellation_policy text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3. Villa Facilities
CREATE TABLE public.villa_facilities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  icon_name text NOT NULL DEFAULT 'check',
  is_featured boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 4. Villa Gallery
CREATE TABLE public.villa_gallery (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  storage_path text NOT NULL UNIQUE,
  category public.gallery_category NOT NULL DEFAULT 'other',
  caption text,
  alt_text text NOT NULL,
  is_cover boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
-- Ensure at most one cover image
CREATE UNIQUE INDEX villa_gallery_single_cover_idx
  ON public.villa_gallery (is_cover) WHERE (is_cover = true);

-- 5. Special Rates (Peak Season / Date Override)
CREATE TABLE public.special_rates (
  rate_date date PRIMARY KEY,
  nightly_price bigint NOT NULL CHECK (nightly_price >= 0),
  label text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 6. Blocked Dates (Maintenance / Owner Use)
CREATE TABLE public.blocked_dates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  start_date date NOT NULL,
  end_date date NOT NULL, -- exclusive (checkout-style) OR inclusive converted consistently; we use [start_date, end_date) half-open!
  blocked_range daterange GENERATED ALWAYS AS (daterange(start_date, end_date, '[)')) STORED,
  reason text NOT NULL,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (end_date > start_date)
);
CREATE INDEX blocked_dates_range_gist_idx ON public.blocked_dates USING gist (blocked_range);

-- 7. Customers (CRM Directory)
CREATE TABLE public.customers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL,
  whatsapp_number text NOT NULL UNIQUE CHECK (whatsapp_number ~ '^628[0-9]{7,12}$'),
  email text,
  address text,
  internal_notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 8. Bookings (Core Reservation + Immutable Financial Snapshot)
CREATE TABLE public.bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_code text NOT NULL UNIQUE,
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE RESTRICT,
  guest_name text NOT NULL,
  guest_whatsapp text NOT NULL CHECK (guest_whatsapp ~ '^628[0-9]{7,12}$'),
  guest_email text,
  check_in date NOT NULL,
  check_out date NOT NULL,
  stay_range daterange GENERATED ALWAYS AS (daterange(check_in, check_out, '[)')) STORED,
  nights_count integer NOT NULL CHECK (nights_count >= 1),
  guest_count smallint NOT NULL CHECK (guest_count >= 1),
  special_requests text,
  status public.booking_status NOT NULL DEFAULT 'awaiting_payment',
  source text NOT NULL DEFAULT 'website' CHECK (source IN ('website', 'admin_manual')),
  hold_expires_at timestamptz,
  requester_ip_hash text,
  price_breakdown jsonb NOT NULL DEFAULT '[]'::jsonb,
  subtotal_amount bigint NOT NULL CHECK (subtotal_amount >= 0),
  discount_amount bigint NOT NULL DEFAULT 0 CHECK (discount_amount >= 0 AND discount_amount <= subtotal_amount),
  discount_reason text,
  extra_charge_amount bigint NOT NULL DEFAULT 0 CHECK (extra_charge_amount >= 0),
  extra_charge_note text,
  total_amount bigint GENERATED ALWAYS AS (subtotal_amount - discount_amount + extra_charge_amount) STORED,
  dp_percentage_snapshot smallint NOT NULL CHECK (dp_percentage_snapshot BETWEEN 10 AND 100),
  dp_amount bigint NOT NULL CHECK (dp_amount >= 0),
  cancellation_reason text,
  admin_notes text,
  confirmed_at timestamptz,
  completed_at timestamptz,
  cancelled_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (check_out > check_in),
  CHECK (nights_count = (check_out - check_in)),
  CONSTRAINT bookings_no_overlap
    EXCLUDE USING gist (stay_range WITH &&)
    WHERE (status IN ('awaiting_payment', 'awaiting_confirmation', 'confirmed'))
);

CREATE INDEX bookings_customer_id_idx ON public.bookings (customer_id);
CREATE INDEX bookings_status_idx ON public.bookings (status);
CREATE INDEX bookings_check_in_idx ON public.bookings (check_in);
CREATE INDEX bookings_hold_expiry_idx
  ON public.bookings (hold_expires_at)
  WHERE (status = 'awaiting_payment' AND hold_expires_at IS NOT NULL);
CREATE INDEX bookings_active_hold_wa_idx
  ON public.bookings (guest_whatsapp)
  WHERE (status = 'awaiting_payment');
CREATE INDEX bookings_active_hold_ip_idx
  ON public.bookings (requester_ip_hash)
  WHERE (status = 'awaiting_payment' AND requester_ip_hash IS NOT NULL);

-- 9. Payments (Ledger: DP, Pelunasan, Tambahan, Refund)
CREATE TABLE public.payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  payment_type public.payment_type NOT NULL,
  status public.payment_status NOT NULL DEFAULT 'pending_verification',
  amount bigint NOT NULL CHECK (amount > 0),
  payment_method text NOT NULL DEFAULT 'Transfer Bank',
  payment_date date NOT NULL DEFAULT (now() AT TIME ZONE 'Asia/Jakarta')::date,
  proof_path text,
  sender_note text,
  rejection_reason text,
  admin_notes text,
  verified_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX payments_booking_id_idx ON public.payments (booking_id);
CREATE INDEX payments_status_idx ON public.payments (status);
CREATE INDEX payments_verified_date_idx
  ON public.payments (payment_date)
  WHERE (status = 'verified');

-- 10. Rate Limit Events (Server-Only Anti-Abuse)
CREATE TABLE public.rate_limit_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  action_key text NOT NULL,
  actor_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX rate_limit_events_lookup_idx
  ON public.rate_limit_events (action_key, actor_hash, created_at DESC);
```

*(Tambahkan trigger `BEFORE UPDATE` `set_updated_at()` pada `villa_settings`, `villa_facilities`, `special_rates`, `customers`, `bookings`, dan `payments` pada migrasi Phase 1.)*

---

## 4. Row Level Security (RLS) Policies

Semua 10 tabel mengaktifkan `ALTER TABLE ... ENABLE ROW LEVEL SECURITY;`.

| Tabel | `anon` | `authenticated` (Admin via `private.is_admin()`) |
| :--- | :--- | :--- |
| `villa_settings` | `SELECT` (`true`) | `SELECT`, `UPDATE` (`USING` + `WITH CHECK`) |
| `villa_facilities` | `SELECT` (`is_active = true`) | `SELECT`, `INSERT`, `UPDATE`, `DELETE` |
| `villa_gallery` | `SELECT` (`true`) | `SELECT`, `INSERT`, `UPDATE`, `DELETE` |
| `special_rates` | `SELECT` (`true`) | `SELECT`, `INSERT`, `UPDATE`, `DELETE` |
| `blocked_dates` | **NONE** (via RPC publik saja) | `SELECT`, `INSERT`, `UPDATE`, `DELETE` |
| `customers` | **NONE** | `SELECT`, `INSERT`, `UPDATE`, `DELETE` |
| `bookings` | **NONE** | `SELECT`, `INSERT`, `UPDATE`, `DELETE` |
| `payments` | **NONE** | `SELECT`, `INSERT`, `UPDATE`, `DELETE` |
| `admin_users` | **NONE** | `SELECT` (`user_id = (SELECT auth.uid())`) saja |
| `rate_limit_events` | **NONE** | **NONE** (`service_role` / RPC internal saja) |

### Pola Policy RLS Wajib (Modern Supabase)
```sql
-- Defense-in-depth: cabut hak akses langsung anon pada tabel sensitif
REVOKE ALL ON TABLE
  public.admin_users,
  public.blocked_dates,
  public.customers,
  public.bookings,
  public.payments,
  public.rate_limit_events
FROM anon;

-- Contoh benar untuk tabel Admin-only (bookings, customers, payments, blocked_dates)
CREATE POLICY "admin_select_bookings" ON public.bookings
  FOR SELECT TO authenticated
  USING ((SELECT private.is_admin()));

CREATE POLICY "admin_insert_bookings" ON public.bookings
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT private.is_admin()));

CREATE POLICY "admin_update_bookings" ON public.bookings
  FOR UPDATE TO authenticated
  USING ((SELECT private.is_admin()))
  WITH CHECK ((SELECT private.is_admin()));

CREATE POLICY "admin_delete_bookings" ON public.bookings
  FOR DELETE TO authenticated
  USING ((SELECT private.is_admin()));
```

---

## 5. Atomic RPC Functions & Concurrency Lock

Semua mutasi tanggal memakai transaksi tunggal dengan `PERFORM pg_advisory_xact_lock(72301);` (kunci properti tunggal Villa) dan selalu memanggil `PERFORM private.expire_stale_holds();` terlebih dahulu.

| Fungsi RPC | Akses Eksekusi | Tanggung Jawab Atomik |
| :--- | :--- | :--- |
| `private.expire_stale_holds()` | Internal / `pg_cron` | `UPDATE bookings SET status = 'expired' WHERE status = 'awaiting_payment' AND hold_expires_at <= now()` |
| `public.get_public_availability(p_from date, p_to date)` | `anon`, `authenticated`, `service_role` (`SECURITY DEFINER`) | Clamp rentang maks 366 hari -> lazy expire stale holds (di bawah `pg_advisory_xact_lock(72301)` bila ada hold kedaluwarsa) -> mengembalikan daftar tanggal tidak tersedia (`unavailable_date`, `reason_type`: `'booked'` atau `'blocked'`) tanpa PII tamu. |
| `public.create_guest_booking(...)` | **`service_role` ONLY** (`REVOKE` dari `PUBLIC`/`anon`/`authenticated`) | Acquire advisory lock -> lazy expire -> cek rate limit & maks 1 active `awaiting_payment` hold per WA & IP hash -> validasi tanggal vs `blocked_dates` & `bookings` -> hitung `price_breakdown` + `subtotal_amount` + `dp_amount` dari DB -> upsert `customers` -> generate kode `VPR-YYMM-XXXX` -> insert `bookings`. |
| `public.record_guest_payment_proof(...)` | **`service_role` ONLY** | Verifikasi `booking_code` + `whatsapp_number` + cek maks 5 bukti/booking -> insert `payments` (`pending_verification`) -> jika `bookings.status = 'awaiting_payment'`, update ke `awaiting_confirmation` & `hold_expires_at = NULL`. |
| `public.create_admin_booking(...)` | `authenticated` (`SECURITY INVOKER` + `private.is_admin()` guard) | Sama seperti guest booking namun mendukung `discount_amount`/`discount_reason`, `extra_charge_amount`/`extra_charge_note`, status awal `awaiting_payment` atau `confirmed`, dan opsional pencatatan DP langsung. |
| `public.reschedule_booking(p_booking_id, p_new_check_in, p_new_check_out, p_recalculate_price, p_reason)` | `authenticated` (`SECURITY INVOKER` + `private.is_admin()` guard) | Acquire advisory lock -> lazy expire -> cek bentrok `bookings` (kecuali `id = p_booking_id`) & `blocked_dates` -> update `check_in`/`check_out`/`nights_count`, hitung ulang `price_breakdown`/`subtotal_amount`/`dp_amount` (jika `p_recalculate_price = true`) -> kembalikan `overpaid_amount` bila pembayaran terverifikasi melebihi total baru. |
| `public.verify_payment(p_payment_id, p_verified_amount, p_payment_method, p_admin_notes)` | `authenticated` (`SECURITY INVOKER` + `private.is_admin()` guard) | Update `payments` ke `verified` -> hitung `net_paid_amount` -> jika `bookings.status IN ('awaiting_payment', 'awaiting_confirmation')` dan `net_paid_amount >= dp_amount`, ubah booking ke `confirmed` (`confirmed_at = now()`, `hold_expires_at = NULL`). |
| `public.reject_payment(p_payment_id, p_rejection_reason)` | `authenticated` (`SECURITY INVOKER` + `private.is_admin()` guard) | Update `payments` ke `rejected` -> jika booking `awaiting_confirmation` dan tidak ada `payments` lain berstatus `pending_verification`, kembalikan booking ke `awaiting_payment` dengan `hold_expires_at = now() + (villa_settings.hold_hours || ' hours')::interval`. |
| `public.get_admin_dashboard_kpis(p_today, p_month_start, p_month_end, p_today_start, p_tomorrow_start)` | `authenticated` (`SECURITY INVOKER` + `private.is_admin()` guard) | Menghitung seluruh KPI Dashboard Admin (total pemesanan bulan ini & sepanjang waktu, booking hari ini, reservasi mendatang, menunggu bayar/verifikasi, pendapatan bulan ini & kumulatif) dalam 1 round-trip SQL agregat tanpa full-table JS scan. |
| `public.get_financial_report(p_start date, p_end date)` | `authenticated` (`SECURITY INVOKER` + `private.is_admin()` guard) | Menghitung 4 KPI resmi periode: `verified_cash_received` (basis `payment_date`, `refund` minus), `booking_count` & `gross_booking_value` (basis `check_in`, `confirmed`+`completed`), `occupied_nights` & `occupancy_rate` (irisan malam aktual `[p_start, p_end]`), dan `outstanding_balance`. |
| `public.create_blocked_date(p_start_date date, p_end_date date, p_reason text)` | `authenticated` (`SECURITY INVOKER` + `private.is_admin()` guard) | Acquire advisory lock -> lazy expire -> cek bentrok terhadap booking aktif -> insert `blocked_dates` (dilengkapi trigger `BEFORE INSERT OR UPDATE` `blocked_dates_no_booking_overlap_trg` di level tabel sebagai defense-in-depth). |

---

## 6. Storage Buckets & Policies

1. **`villa-gallery` (Public Bucket — Foto Villa):**
   - `public = true` sehingga URL publik objek (`/storage/v1/object/public/villa-gallery/...`) terbaca langsung tanpa policy `SELECT` `anon` yang membuka enumerasi/listing bucket (`0025_public_bucket_allows_listing`).
   - `SELECT`, `INSERT`, `UPDATE` (`USING` + `WITH CHECK`), `DELETE`: `TO authenticated` (`bucket_id = 'villa-gallery' AND (SELECT private.is_admin())`). *(Wajib lengkap `SELECT` + `INSERT` + `UPDATE` agar upsert file tidak gagal diam-diam.)*
2. **`payment-proofs` (Private Bucket — Bukti Transfer):**
   - `public = false`.
   - `SELECT`, `INSERT`, `UPDATE`, `DELETE`: `TO authenticated` (`bucket_id = 'payment-proofs' AND private.is_admin()`).
   - **ZERO policy untuk `anon`!** Unggahan tamu & pembuatan Signed URL dilakukan melalui Server Action tervalidasi menggunakan `src/lib/supabase/admin.ts`.

---

## 7. Scheduled Maintenance (`pg_cron`)

```sql
-- Setiap 15 menit: kedaluwarsakan hold yang lewat batas + bersihkan log rate limit > 24 jam
SELECT cron.schedule(
  'villa-maintenance',
  '*/15 * * * *',
  $$
    SELECT private.expire_stale_holds();
    DELETE FROM public.rate_limit_events WHERE created_at < now() - interval '24 hours';
  $$
);
```

---

## 8. Initial Seed Data (Bahasa Indonesia Realistis)

Saat Phase 1, jalankan seed awal untuk:
- `villa_settings` (`id = 1`):
  - `name`: `'Villa'`
  - `tagline`: `'Ketenangan tropis privat untuk berkumpul bersama keluarga dan sahabat.'`
  - `max_guests`: `10`, `bedrooms`: `3`, `bathrooms`: `3`
  - `weekday_price`: `1750000`, `weekend_price`: `2250000`, `weekend_nights`: `'{5,6}'`
  - `dp_percentage`: `50`, `hold_hours`: `24`, `check_in_time`: `'14:00'`, `check_out_time`: `'12:00'`
  - Placeholder rekening & WA (`'BCA'`, `'1234567890'`, `'Pengelola Villa'`, `'6281234567890'`) — siap diubah langsung dari `/admin/pengaturan`.
- `villa_facilities`: 8 fasilitas awal (mis. Kolam Renang Privat, 3 Kamar Tidur AC, Ruang Keluarga Luas, Dapur Lengkap, Wi-Fi Cepat, Parkir 3 Mobil, Area BBQ & Taman, Water Heater — 6 ditandai `is_featured = true`).
- Catatan seed Admin pertama: buat user via Supabase Dashboard -> Auth -> Users, lalu jalankan `INSERT INTO public.admin_users (user_id, full_name) VALUES ('<auth-user-uuid>', 'Pengelola Villa');`.


---

## 9. Ekstensi Multi-Tipe Kamar & Seed Resmi Villa Pondok Rumi (`20261211134901`)

Migrasi [20261211134901_add_multi_room_types_and_villa_pondok_rumi.sql](../supabase/migrations/20261211134901_add_multi_room_types_and_villa_pondok_rumi.sql) memperluas skema menjadi model **Multi-Tipe Kamar** untuk **Villa Pondok Rumi** tanpa memutus kontrak keamanan RLS:

1. **Tabel `public.rooms` (RLS aktif):**
   - Kolom: `id uuid PK`, `slug text UNIQUE`, `name text`, `short_description text`, `description text`, `weekday_price bigint`, `weekend_price bigint`, `max_guests integer`, `bed_type text`, `highlights text[]`, `sort_order integer`, `is_active boolean`, `created_at`, `updated_at`.
   - Policies: `anon` hanya boleh `SELECT` baris `is_active = true`; `authenticated` penuh CRUD hanya bila `(SELECT private.is_admin())`.
   - Seed 6 tipe kamar flat (hari biasa = akhir pekan): `kamar-standard` (Rp 200.000, maks 2), `kamar-superior` (Rp 225.000, maks 2), `kamar-deluxe` (Rp 250.000, maks 2), `kamar-executive` (Rp 275.000, maks 2), `kamar-suite-view` (Rp 300.000, maks 3), `kamar-premier-view` (Rp 350.000, maks 2).
2. **Integrasi `room_id` & Constraint Anti Double-Booking Per Kamar:**
   - `public.villa_gallery.room_id uuid REFERENCES public.rooms(id) ON DELETE SET NULL` (23 foto asli dari Google Drive di bucket `villa-gallery/rooms/<slug>/`).
   - `public.bookings.room_id uuid NOT NULL REFERENCES public.rooms(id) ON DELETE RESTRICT` dan `room_name_snapshot text NOT NULL`.
   - Constraint GiST diganti dari global menjadi per kamar: `bookings_no_overlap_per_room EXCLUDE USING gist (room_id WITH =, stay_range WITH &&) WHERE (status IN ('awaiting_payment', 'awaiting_confirmation', 'confirmed'))`.
   - `public.blocked_dates.room_id uuid REFERENCES public.rooms(id) ON DELETE CASCADE` (`NULL` = memblokir semua kamar; non-null = 1 tipe kamar). Trigger `private.guard_blocked_dates_overlap()` memeriksa bentrok sesuai scope `room_id`.
   - `public.special_rates` diperluas dengan `id uuid PK` dan `room_id uuid REFERENCES public.rooms(id) ON DELETE CASCADE` plus partial unique index `special_rates_global_date_uidx` (`WHERE room_id IS NULL`) dan `special_rates_room_date_uidx` (`WHERE room_id IS NOT NULL`). Prioritas kalkulasi harga: tarif khusus per kamar > tarif khusus global > tarif akhir pekan/hari biasa kamar.
3. **Pembaruan RPC Atomik:**
   - `private.calculate_stay_pricing(p_room_id, p_check_in, p_check_out, ...)`
   - `public.get_public_availability(p_from, p_to, p_room_id DEFAULT NULL)` (`SECURITY DEFINER`, nol PII)
   - `public.get_all_rooms_public_availability(p_from, p_to)` (`SECURITY DEFINER`, 1 round-trip semua kamar aktif, nol PII)
   - `public.create_guest_booking(..., p_room_id DEFAULT NULL)` (`SECURITY DEFINER`, `service_role` only)
   - `public.create_admin_booking(..., p_room_id DEFAULT NULL)` (`SECURITY INVOKER` + `private.is_admin()`)
   - `public.reschedule_booking(..., p_new_room_id DEFAULT NULL)` (`SECURITY INVOKER` + `private.is_admin()`)
   - `public.create_blocked_date(p_start_date, p_end_date, p_reason, p_room_id DEFAULT NULL)` (`SECURITY INVOKER` + `private.is_admin()`)
   - `public.get_financial_report(p_start, p_end)` — menghitung okupansi multi-kamar (`occupied_room_nights / (period_days * active_rooms)`).

---

## 10. Ekstensi Inventaris Multi-Unit Fisik (17 Kamar) & Revisi Resmi Telaga Sarangan (`20261212123000`)

Migrasi [20261212123000_multi_unit_rooms_sarangan_revision.sql](../supabase/migrations/20261212123000_multi_unit_rooms_sarangan_revision.sql) (diterapkan ke Supabase Cloud melalui dua migrasi berurutan `multi_unit_rooms_schema_and_sarangan_data` dan `multi_unit_atomic_rpcs`) memperluas model multi-tipe kamar menjadi **6 tipe kamar yang didukung 17 unit kamar fisik** sekaligus menyelaraskan seluruh data resmi Villa Pondok Rumi di Telaga Sarangan, Magetan:

1. **Daftar Fasilitas Lengkap Per Tipe (`public.rooms.facilities`):**
   - Menambahkan kolom `facilities text[] NOT NULL DEFAULT '{}'::text[]` pada `public.rooms` untuk menyimpan daftar fasilitas lengkap resmi (10–13 item per tipe kamar) terpisah dari `highlights` ringkas.
   - Penamaan resmi tipe kamar menyertakan nomor unit: `Kamar Standard (No. 1 & 2)` (Rp 200.000, 2 unit), `Kamar Superior (No. 15 & 16)` (Rp 225.000, 2 unit), `Kamar Deluxe (No. 5, 6, 7, 8)` (Rp 250.000, 4 unit), `Kamar Executive (No. 4, 20, 21, 22)` (Rp 275.000, 4 unit), `Kamar Suite View (No. 9, 10, 17, 18)` (Rp 300.000, maks 3 tamu, 4 unit), dan `Kamar Premier View (No. 11)` (Rp 350.000, 1 unit).
2. **Tabel Unit Kamar Fisik `public.room_units` (RLS aktif):**
   - Kolom: `id uuid PK`, `room_id uuid NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE`, `unit_number integer NOT NULL UNIQUE`, `unit_label text NOT NULL` (mis. `'Kamar 1'`), `sort_order integer NOT NULL DEFAULT 0`, `is_active boolean NOT NULL DEFAULT true`, `created_at`, `updated_at`.
   - Indeks: `room_units_room_id_sort_idx (room_id, sort_order, unit_number)`.
   - Policies: `anon` hanya boleh `SELECT` baris `is_active = true`; `authenticated` penuh CRUD hanya bila `(SELECT private.is_admin())`.
   - Seed 17 unit fisik aktif: `1, 2, 15, 16, 5, 6, 7, 8, 4, 20, 21, 22, 9, 10, 17, 18, 11`.
3. **Alokasi Unit Fisik & Anti Double-Booking Per Unit (`bookings` & `blocked_dates`):**
   - `public.bookings.room_unit_id uuid NOT NULL REFERENCES public.room_units(id) ON DELETE RESTRICT` dan `room_unit_label_snapshot text NOT NULL` dengan indeks FK `bookings_room_unit_id_check_in_idx (room_unit_id, check_in)`.
   - Constraint GiST ditingkatkan dari per tipe kamar menjadi per unit fisik: `bookings_no_overlap_per_unit EXCLUDE USING gist (room_unit_id WITH =, stay_range WITH &&) WHERE (status IN ('awaiting_payment', 'awaiting_confirmation', 'confirmed'))` sehingga beberapa tamu dapat menginap bersamaan pada unit berbeda dalam tipe kamar yang sama, namun 1 unit fisik tidak mungkin ter-double-booking.
   - `public.blocked_dates.room_unit_id uuid REFERENCES public.room_units(id) ON DELETE CASCADE` (indeks `blocked_dates_room_unit_id_idx`). Scope blokir mendukung 3 tingkat: seluruh villa (`room_id IS NULL AND room_unit_id IS NULL`), seluruh unit dalam 1 tipe kamar (`room_id IS NOT NULL AND room_unit_id IS NULL`), atau 1 unit kamar fisik spesifik (`room_unit_id IS NOT NULL`). Trigger `private.guard_blocked_dates_overlap()` memeriksa bentrok booking aktif sesuai scope tersebut.
4. **Pembaruan Data Resmi Lokasi & Kontak (`villa_settings`, `villa_facilities`, `villa_gallery`):**
   - `whatsapp_number = '628176652835'` (`+62 817-6652-835`), `maps_url = 'https://maps.app.goo.gl/eQ748JzFL7w275Jd8?g_st=ic'`, `address = 'Jl. Sarangan-Cemorosewu RT.01/RW.01, Sarangan, Kec. Plaosan, Kabupaten Magetan, Jawa Timur 63361'`, `bedrooms = 17`, `bathrooms = 17`, `max_guests = 38`.
   - Seluruh copywriting publik (`tagline`, `description`, fasilitas villa, dan caption galeri) menggunakan terminologi resmi **di Pinggir Telaga** & **Telaga Sarangan**.
5. **Pembaruan RPC Atomik Multi-Unit:**
   - `public.get_public_availability(p_from, p_to, p_room_id DEFAULT NULL)` & `public.get_all_rooms_public_availability(p_from, p_to)` (`SECURITY DEFINER`, nol PII): menandai sebuah tanggal penuh (`booked`/`pending`/`blocked`) pada tipe kamar hanya apabila **seluruh unit aktif** pada tipe kamar tersebut tidak tersedia pada tanggal itu.
   - `public.create_guest_booking(..., p_room_id DEFAULT NULL)` (`SECURITY DEFINER`, `service_role` only): di bawah `pg_advisory_xact_lock`, otomatis mengalokasikan unit fisik pertama yang bebas (`ORDER BY sort_order, unit_number`) pada tipe kamar pilihan dan menyimpan `room_unit_id` + `room_unit_label_snapshot`.
   - `public.create_admin_booking(..., p_room_id DEFAULT NULL, p_room_unit_id DEFAULT NULL)` & `public.reschedule_booking(..., p_new_room_id DEFAULT NULL, p_new_room_unit_id DEFAULT NULL)` (`SECURITY INVOKER` + `private.is_admin()`): mendukung pemilihan unit fisik spesifik oleh Admin atau alokasi otomatis bila `NULL`.
   - `public.create_blocked_date(p_start_date, p_end_date, p_reason, p_room_id DEFAULT NULL, p_room_unit_id DEFAULT NULL)` (`SECURITY INVOKER` + `private.is_admin()`): mendukung pemblokiran per unit fisik, per tipe kamar, atau seluruh villa.
   - `public.get_financial_report(p_start, p_end)` (`SECURITY INVOKER` + `private.is_admin()`): menghitung okupansi berdasarkan `COUNT(DISTINCT (b.room_unit_id, night_date)) / (period_days * active_units)` (17 unit aktif).

---

## 11. Pengerasan Keamanan, Retensi Log `pg_cron` & Anti-Pause Free Tier (`20261213102000`)

Migrasi [20261213102000_security_hardening_and_cron_maintenance.sql](../supabase/migrations/20261213102000_security_hardening_and_cron_maintenance.sql) memperkeras hak akses database dan melindungi kuota Supabase Free Tier jangka panjang:

1. **Prinsip Least-Privilege Tabel (`REVOKE TRUNCATE, REFERENCES, TRIGGER`):**
   - Mencabut hak `TRUNCATE` (yang dapat melewati RLS di PostgreSQL), `REFERENCES`, dan `TRIGGER` dari role `anon` dan `authenticated` pada seluruh tabel `public` serta `ALTER DEFAULT PRIVILEGES`.
2. **Batas Rentang Tanggal RPC Publik & Pemesanan Tamu:**
   - `get_public_availability` & `get_all_rooms_public_availability` membatasi `v_from` pada `[CURRENT_DATE - 31, CURRENT_DATE + 730]` dan `v_to <= LEAST(v_from + 365, CURRENT_DATE + 1095)` untuk mencegah overflow tanggal ekstrem & scraping historis.
   - `create_guest_booking` menolak `p_check_in > (v_today + 365)` secara otoritatif di level database (batas 12 bulan ke depan).
3. **Pembersihan Indeks Duplikat & Retensi Log `pg_cron`:**
   - Menghapus indeks duplikat `public.payments_status_idx` karena `payments_status_created_at_idx (status, created_at)` sudah mencakup pencarian berdasarkan `status`.
   - Memperbarui jadwal `villa-maintenance` (`*/15 * * * *`) agar turut membersihkan `cron.job_run_details` yang lebih lama dari 7 hari sehingga database 500 MB Free Tier tidak pernah penuh oleh log riwayat cron.
4. **Anti-Pause Eksternal 2 Lapis (Free Tier 7-Day Inactivity Protection):**
   - Lapisan 1: Vercel Cron harian (`0 20 * * *` / 03:00 WIB) di `vercel.json` memanggil `GET /api/cron/keepalive` yang dilindungi `CRON_SECRET` (`crypto.timingSafeEqual`, fail-closed).
   - Lapisan 2: GitHub Actions cadangan 3-harian (`.github/workflows/supabase-keepalive.yml`).

---

## 12. Pembaruan Moto & Penamaan Bersih Tipe Kamar Publik (`20261215110000` – `20261215111500`)

- Migrasi [20261215110000_update_villa_motto_tagline.sql](../supabase/migrations/20261215110000_update_villa_motto_tagline.sql): memperbarui `villa_settings.tagline` menjadi `'Keindahan Alam, Kenyamanan Menginap.'`.
- Migrasi [20261215111500_clean_room_names_remove_numbers.sql](../supabase/migrations/20261215111500_clean_room_names_remove_numbers.sql): membersihkan nomor kamar dari penamaan dan deskripsi publik pada `public.rooms` (`Kamar Standard`, `Kamar Superior`, `Kamar Deluxe`, `Kamar Executive`, `Kamar Suite View`, `Kamar Premier View`), `villa_settings.full_description`, serta `villa_facilities` (`Free Drink & Snack`) sambil mempertahankan seluruh tarif per malam (Rp 200.000–Rp 350.000) dan 17 unit fisik `public.room_units` tetap utuh.
