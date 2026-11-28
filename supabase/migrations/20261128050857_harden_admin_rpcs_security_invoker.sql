-- =============================================================================
-- Migration 7: Harden Admin RPCs & Internal Helpers to SECURITY INVOKER
--              so Admin RPCs enforce BOTH explicit private.is_admin() checks
--              AND full PostgreSQL Row Level Security (defense-in-depth).
-- Project: Villa Pondok Rummi
-- =============================================================================

-- 1. Switch internal helpers in non-exposed private schema to SECURITY INVOKER
ALTER FUNCTION private.expire_stale_holds() SECURITY INVOKER;
ALTER FUNCTION private.calculate_stay_pricing(date, date, bigint, bigint, smallint) SECURITY INVOKER;
ALTER FUNCTION private.generate_booking_code(timestamptz) SECURITY INVOKER;

-- Grant EXECUTE to authenticated (non-exposed schema; RLS applies because SECURITY INVOKER)
GRANT EXECUTE ON FUNCTION private.expire_stale_holds() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.calculate_stay_pricing(date, date, bigint, bigint, smallint) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.generate_booking_code(timestamptz) TO authenticated, service_role;

-- 2. Switch all 6 Admin RPCs to SECURITY INVOKER (eliminates unnecessary RLS bypass)
ALTER FUNCTION public.create_admin_booking(
  date, date, text, text, text, smallint, text,
  bigint, text, bigint, text, public.booking_status, text,
  bigint, public.payment_type, text, date
) SECURITY INVOKER;

ALTER FUNCTION public.reschedule_booking(
  uuid, date, date, boolean, text
) SECURITY INVOKER;

ALTER FUNCTION public.verify_payment(
  uuid, bigint, text, text
) SECURITY INVOKER;

ALTER FUNCTION public.reject_payment(
  uuid, text
) SECURITY INVOKER;

ALTER FUNCTION public.get_financial_report(
  date, date
) SECURITY INVOKER;

ALTER FUNCTION public.create_blocked_date(
  date, date, text
) SECURITY INVOKER;
