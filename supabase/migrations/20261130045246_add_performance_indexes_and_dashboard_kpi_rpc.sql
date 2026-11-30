-- =============================================================================
-- Migration 10: Performance Indexes & Consolidated Admin Dashboard KPI RPC
-- Project: Villa
-- =============================================================================

CREATE INDEX IF NOT EXISTS bookings_created_at_idx
  ON public.bookings (created_at DESC);

CREATE INDEX IF NOT EXISTS bookings_check_out_idx
  ON public.bookings (check_out);

CREATE INDEX IF NOT EXISTS payments_status_created_at_idx
  ON public.payments (status, created_at ASC);

CREATE INDEX IF NOT EXISTS payments_created_at_idx
  ON public.payments (created_at DESC);

CREATE INDEX IF NOT EXISTS customers_updated_at_idx
  ON public.customers (updated_at DESC);

CREATE OR REPLACE FUNCTION public.get_admin_dashboard_kpis(
  p_today date,
  p_month_start date,
  p_month_end date,
  p_today_start timestamptz,
  p_tomorrow_start timestamptz
)
RETURNS TABLE (
  total_bookings_month integer,
  total_bookings_all_time integer,
  today_new_bookings_count integer,
  upcoming_reservations_count integer,
  waiting_payment_or_confirmation_count integer,
  monthly_verified_revenue bigint,
  cumulative_verified_revenue bigint
)
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_total_bookings_month integer := 0;
  v_total_bookings_all_time integer := 0;
  v_today_new_bookings_count integer := 0;
  v_upcoming_reservations_count integer := 0;
  v_waiting_count integer := 0;
  v_monthly_verified_revenue bigint := 0;
  v_cumulative_verified_revenue bigint := 0;
BEGIN
  IF NOT private.is_admin() THEN
    RAISE EXCEPTION 'UNAUTHORIZED: Akses ditolak. Hanya pengelola yang diizinkan.'
      USING ERRCODE = '42501';
  END IF;

  SELECT
    COUNT(*) FILTER (
      WHERE b.status IN ('confirmed', 'completed')
        AND b.check_in BETWEEN p_month_start AND p_month_end
    )::integer,
    COUNT(*) FILTER (
      WHERE b.status IN ('confirmed', 'completed')
    )::integer,
    COUNT(*) FILTER (
      WHERE b.created_at >= p_today_start
        AND b.created_at < p_tomorrow_start
    )::integer,
    COUNT(*) FILTER (
      WHERE b.status = 'confirmed'
        AND b.check_in >= p_today
    )::integer,
    COUNT(*) FILTER (
      WHERE b.status IN ('awaiting_payment', 'awaiting_confirmation')
    )::integer
  INTO
    v_total_bookings_month,
    v_total_bookings_all_time,
    v_today_new_bookings_count,
    v_upcoming_reservations_count,
    v_waiting_count
  FROM public.bookings b;

  SELECT
    COALESCE(
      SUM(CASE WHEN p.payment_type = 'refund' THEN -p.amount ELSE p.amount END)
      FILTER (WHERE p.payment_date BETWEEN p_month_start AND p_month_end),
      0
    )::bigint,
    COALESCE(
      SUM(CASE WHEN p.payment_type = 'refund' THEN -p.amount ELSE p.amount END),
      0
    )::bigint
  INTO
    v_monthly_verified_revenue,
    v_cumulative_verified_revenue
  FROM public.payments p
  WHERE p.status = 'verified';

  RETURN QUERY
  SELECT
    v_total_bookings_month,
    v_total_bookings_all_time,
    v_today_new_bookings_count,
    v_upcoming_reservations_count,
    v_waiting_count,
    v_monthly_verified_revenue,
    v_cumulative_verified_revenue;
END;
$$;

REVOKE ALL ON FUNCTION public.get_admin_dashboard_kpis(date, date, date, timestamptz, timestamptz)
  FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.get_admin_dashboard_kpis(date, date, date, timestamptz, timestamptz)
  TO authenticated;
