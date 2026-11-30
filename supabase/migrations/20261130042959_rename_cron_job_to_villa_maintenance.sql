-- =============================================================================
-- Migration 9: Rename pg_cron maintenance job to villa-maintenance
-- Project: Villa
-- =============================================================================

DO $$
DECLARE
  v_job_id bigint;
BEGIN
  FOR v_job_id IN
    SELECT jobid
    FROM cron.job
    WHERE jobname IN ('pondok-rummi-maintenance', 'villa-maintenance')
  LOOP
    PERFORM cron.unschedule(v_job_id);
  END LOOP;
END;
$$;

SELECT cron.schedule(
  'villa-maintenance',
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
