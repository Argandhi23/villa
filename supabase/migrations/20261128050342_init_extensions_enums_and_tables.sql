-- =============================================================================
-- Migration 1: Extensions, Private Schema, Enums, Helper Functions & 10 Tables
-- Project: Villa Pondok Rummi
-- =============================================================================

-- 1. Extensions (installed outside public schema to keep API surface clean)
CREATE EXTENSION IF NOT EXISTS btree_gist WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA pg_catalog;

-- 2. Non-exposed schema for internal security & domain helpers
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC;
GRANT USAGE ON SCHEMA private TO authenticated, service_role;

-- 3. Canonical Enums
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

-- 4. Shared updated_at trigger helper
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
REVOKE ALL ON FUNCTION public.set_updated_at() FROM PUBLIC, anon, authenticated;

-- 5. Table 1: Admin Users (Single Role)
CREATE TABLE public.admin_users (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Internal security helper in non-exposed private schema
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

-- 6. Table 2: Villa Settings (Singleton row id = 1)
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
  weekend_nights smallint[] NOT NULL DEFAULT '{5,6}'
    CHECK (weekend_nights <@ ARRAY[0,1,2,3,4,5,6]::smallint[]),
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

CREATE TRIGGER villa_settings_set_updated_at
  BEFORE UPDATE ON public.villa_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 7. Table 3: Villa Facilities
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

CREATE INDEX villa_facilities_active_sort_idx
  ON public.villa_facilities (sort_order)
  WHERE (is_active = true);

CREATE TRIGGER villa_facilities_set_updated_at
  BEFORE UPDATE ON public.villa_facilities
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 8. Table 4: Villa Gallery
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

CREATE UNIQUE INDEX villa_gallery_single_cover_idx
  ON public.villa_gallery (is_cover)
  WHERE (is_cover = true);

-- 9. Table 5: Special Rates (Peak Season / Date Override)
CREATE TABLE public.special_rates (
  rate_date date PRIMARY KEY,
  nightly_price bigint NOT NULL CHECK (nightly_price >= 0),
  label text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER special_rates_set_updated_at
  BEFORE UPDATE ON public.special_rates
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 10. Table 6: Blocked Dates (Maintenance / Owner Use, half-open [start_date, end_date))
CREATE TABLE public.blocked_dates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  start_date date NOT NULL,
  end_date date NOT NULL,
  blocked_range daterange GENERATED ALWAYS AS (daterange(start_date, end_date, '[)')) STORED,
  reason text NOT NULL,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (end_date > start_date)
);

CREATE INDEX blocked_dates_range_gist_idx
  ON public.blocked_dates USING gist (blocked_range);

CREATE INDEX blocked_dates_created_by_idx
  ON public.blocked_dates (created_by);

-- 11. Table 7: Customers (CRM Directory)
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

CREATE TRIGGER customers_set_updated_at
  BEFORE UPDATE ON public.customers
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 12. Table 8: Bookings (Core Reservation + Immutable Financial Snapshot)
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

CREATE TRIGGER bookings_set_updated_at
  BEFORE UPDATE ON public.bookings
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 13. Table 9: Payments (Ledger: DP, Pelunasan, Tambahan, Refund)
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
CREATE INDEX payments_verified_by_idx ON public.payments (verified_by);
CREATE INDEX payments_status_idx ON public.payments (status);
CREATE INDEX payments_verified_date_idx
  ON public.payments (payment_date)
  WHERE (status = 'verified');

CREATE TRIGGER payments_set_updated_at
  BEFORE UPDATE ON public.payments
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 14. Table 10: Rate Limit Events (Server-Only Anti-Abuse)
CREATE TABLE public.rate_limit_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  action_key text NOT NULL,
  actor_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX rate_limit_events_lookup_idx
  ON public.rate_limit_events (action_key, actor_hash, created_at DESC);

CREATE INDEX rate_limit_events_created_at_idx
  ON public.rate_limit_events (created_at);
