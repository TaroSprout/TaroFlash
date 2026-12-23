DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'purge-downgraded-decks-daily') THEN
    PERFORM cron.unschedule('purge-downgraded-decks-daily');
  END IF;
END $$;
