-- =============================================================================
-- Migration 2: Enable RLS, Revoke Sensitive Grants & Modern Security Policies
-- Project: Villa Pondok Rummi
-- =============================================================================

-- 1. Enable Row Level Security on all 10 public tables
ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.villa_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.villa_facilities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.villa_gallery ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.special_rates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blocked_dates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rate_limit_events ENABLE ROW LEVEL SECURITY;

-- 2. Defense-in-depth privilege revocations
-- Zero direct anon privileges on sensitive tables
REVOKE ALL ON TABLE
  public.admin_users,
  public.blocked_dates,
  public.customers,
  public.bookings,
  public.payments,
  public.rate_limit_events
FROM anon;

-- Public catalog tables are strictly read-only for anon
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON TABLE
  public.villa_settings,
  public.villa_facilities,
  public.villa_gallery,
  public.special_rates
FROM anon;

-- admin_users is read-only for authenticated self-verification (managed via Dashboard/SQL)
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON TABLE public.admin_users FROM authenticated;

-- rate_limit_events is strictly server-only (service_role / SECURITY DEFINER RPCs)
REVOKE ALL ON TABLE public.rate_limit_events FROM authenticated;
REVOKE ALL ON SEQUENCE public.rate_limit_events_id_seq FROM anon, authenticated;

-- 3. Policies: villa_settings
CREATE POLICY "anon_select_villa_settings"
  ON public.villa_settings
  FOR SELECT
  TO anon
  USING (true);

CREATE POLICY "admin_select_villa_settings"
  ON public.villa_settings
  FOR SELECT
  TO authenticated
  USING ((SELECT private.is_admin()));

CREATE POLICY "admin_update_villa_settings"
  ON public.villa_settings
  FOR UPDATE
  TO authenticated
  USING ((SELECT private.is_admin()))
  WITH CHECK ((SELECT private.is_admin()));

-- 4. Policies: villa_facilities
CREATE POLICY "anon_select_active_villa_facilities"
  ON public.villa_facilities
  FOR SELECT
  TO anon
  USING (is_active = true);

CREATE POLICY "admin_select_villa_facilities"
  ON public.villa_facilities
  FOR SELECT
  TO authenticated
  USING ((SELECT private.is_admin()));

CREATE POLICY "admin_insert_villa_facilities"
  ON public.villa_facilities
  FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT private.is_admin()));

CREATE POLICY "admin_update_villa_facilities"
  ON public.villa_facilities
  FOR UPDATE
  TO authenticated
  USING ((SELECT private.is_admin()))
  WITH CHECK ((SELECT private.is_admin()));

CREATE POLICY "admin_delete_villa_facilities"
  ON public.villa_facilities
  FOR DELETE
  TO authenticated
  USING ((SELECT private.is_admin()));

-- 5. Policies: villa_gallery
CREATE POLICY "anon_select_villa_gallery"
  ON public.villa_gallery
  FOR SELECT
  TO anon
  USING (true);

CREATE POLICY "admin_select_villa_gallery"
  ON public.villa_gallery
  FOR SELECT
  TO authenticated
  USING ((SELECT private.is_admin()));

CREATE POLICY "admin_insert_villa_gallery"
  ON public.villa_gallery
  FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT private.is_admin()));

CREATE POLICY "admin_update_villa_gallery"
  ON public.villa_gallery
  FOR UPDATE
  TO authenticated
  USING ((SELECT private.is_admin()))
  WITH CHECK ((SELECT private.is_admin()));

CREATE POLICY "admin_delete_villa_gallery"
  ON public.villa_gallery
  FOR DELETE
  TO authenticated
  USING ((SELECT private.is_admin()));

-- 6. Policies: special_rates
CREATE POLICY "anon_select_special_rates"
  ON public.special_rates
  FOR SELECT
  TO anon
  USING (true);

CREATE POLICY "admin_select_special_rates"
  ON public.special_rates
  FOR SELECT
  TO authenticated
  USING ((SELECT private.is_admin()));

CREATE POLICY "admin_insert_special_rates"
  ON public.special_rates
  FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT private.is_admin()));

CREATE POLICY "admin_update_special_rates"
  ON public.special_rates
  FOR UPDATE
  TO authenticated
  USING ((SELECT private.is_admin()))
  WITH CHECK ((SELECT private.is_admin()));

CREATE POLICY "admin_delete_special_rates"
  ON public.special_rates
  FOR DELETE
  TO authenticated
  USING ((SELECT private.is_admin()));

-- 7. Policies: blocked_dates (Admin-only; public reads go through get_public_availability RPC)
CREATE POLICY "admin_select_blocked_dates"
  ON public.blocked_dates
  FOR SELECT
  TO authenticated
  USING ((SELECT private.is_admin()));

CREATE POLICY "admin_insert_blocked_dates"
  ON public.blocked_dates
  FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT private.is_admin()));

CREATE POLICY "admin_update_blocked_dates"
  ON public.blocked_dates
  FOR UPDATE
  TO authenticated
  USING ((SELECT private.is_admin()))
  WITH CHECK ((SELECT private.is_admin()));

CREATE POLICY "admin_delete_blocked_dates"
  ON public.blocked_dates
  FOR DELETE
  TO authenticated
  USING ((SELECT private.is_admin()));

-- 8. Policies: customers (Admin-only; zero anon access)
CREATE POLICY "admin_select_customers"
  ON public.customers
  FOR SELECT
  TO authenticated
  USING ((SELECT private.is_admin()));

CREATE POLICY "admin_insert_customers"
  ON public.customers
  FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT private.is_admin()));

CREATE POLICY "admin_update_customers"
  ON public.customers
  FOR UPDATE
  TO authenticated
  USING ((SELECT private.is_admin()))
  WITH CHECK ((SELECT private.is_admin()));

CREATE POLICY "admin_delete_customers"
  ON public.customers
  FOR DELETE
  TO authenticated
  USING ((SELECT private.is_admin()));

-- 9. Policies: bookings (Admin-only; zero anon access)
CREATE POLICY "admin_select_bookings"
  ON public.bookings
  FOR SELECT
  TO authenticated
  USING ((SELECT private.is_admin()));

CREATE POLICY "admin_insert_bookings"
  ON public.bookings
  FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT private.is_admin()));

CREATE POLICY "admin_update_bookings"
  ON public.bookings
  FOR UPDATE
  TO authenticated
  USING ((SELECT private.is_admin()))
  WITH CHECK ((SELECT private.is_admin()));

CREATE POLICY "admin_delete_bookings"
  ON public.bookings
  FOR DELETE
  TO authenticated
  USING ((SELECT private.is_admin()));

-- 10. Policies: payments (Admin-only; zero anon access)
CREATE POLICY "admin_select_payments"
  ON public.payments
  FOR SELECT
  TO authenticated
  USING ((SELECT private.is_admin()));

CREATE POLICY "admin_insert_payments"
  ON public.payments
  FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT private.is_admin()));

CREATE POLICY "admin_update_payments"
  ON public.payments
  FOR UPDATE
  TO authenticated
  USING ((SELECT private.is_admin()))
  WITH CHECK ((SELECT private.is_admin()));

CREATE POLICY "admin_delete_payments"
  ON public.payments
  FOR DELETE
  TO authenticated
  USING ((SELECT private.is_admin()));

-- 11. Policies: admin_users (Authenticated self-check only)
CREATE POLICY "admin_select_own_membership"
  ON public.admin_users
  FOR SELECT
  TO authenticated
  USING (user_id = (SELECT auth.uid()));

-- 12. rate_limit_events intentionally has RLS enabled with ZERO client policies
--     (accessed strictly via service_role and SECURITY DEFINER RPCs).
