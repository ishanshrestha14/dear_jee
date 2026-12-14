-- Schedules the daily come-back email job. Run BY HAND, once, in the Supabase
-- SQL editor, AFTER the two Vault secrets below exist (Dashboard -> Project
-- Settings -> Vault, or vault.create_secret):
--
--   come_back_function_url  the full URL of the send-come-back-emails function
--   cron_secret             the same value as the function's CRON_SECRET secret
--
-- Nothing secret is committed: both values are read from vault.decrypted_secrets
-- inside the job's command, each time it runs.
--
-- 15 3 * * * is 03:15 UTC, which is 09:00 in Nepal (UTC+5:45, no daylight
-- saving). The function computes "today" in EMAIL_TIMEZONE itself.
--
-- cron.schedule with an existing job name replaces that job, so re-running
-- this file is safe and does not create a second schedule.
--
-- The command is quoted with $cmd$ rather than $$ so it may contain either.

select cron.schedule(
  'send-come-back-emails',
  '15 3 * * *',
  $cmd$
  select net.http_post(
    url     := (select decrypted_secret from vault.decrypted_secrets
                 where name = 'come_back_function_url'),
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets
                         where name = 'cron_secret')
    ),
    body    := '{}'::jsonb,
    -- The function sends emails over SMTP one at a time and stops starting new
    -- sends after its own 90 s budget; pg_net's default timeout (about 5 s)
    -- would record most runs as timed out. 150 s leaves room past the budget
    -- for the last send and the response.
    timeout_milliseconds := 150000
  );
  $cmd$
);
