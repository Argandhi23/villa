-- =============================================================================
-- Migration 5: Scheduled Maintenance via pg_cron (every 15 minutes)
--              - Expires stale awaiting_payment holds under advisory lock 72301
--              - Cleans up rate_limit_events older than 24 hours
-- Project: Villa Pondok Rummi
-- =============================================================================

DO $$
DECLARE
  v_existing_job_id bigint;
BEGIN
  SELECT jobid
  INTO v_existing_job_id
  FROM cron.job
  WHERE jobname = 'pondok-rummi-maintenance'
  LIMIT 1;

  IF v_existing_job_id IS NOT NULL THEN
    PERFORM cron.unschedule(v_existing_job_id);
  END IF;
END;
$$;

SELECT cron.schedule(
  'pondok-rummi-maintenance',
  '*/15 * * * *',
  $cron$
  DO $job$
  BEGIN
    PERFORM pg_advisory_xact_lock(72301);
    PERFORM private.expire_stale_holds();
    DELETE FROM public.rate_limit_events
    WHERE created_at < now() - interval '24 hours';
  END;
  $job$;
  $cron$
);
