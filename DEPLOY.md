# Deploying Dear Jee

Hosted on Vercel at `dearjee.vercel.app`. Supabase is the backend; there is no
server-side application code.

## First-time setup

1. **Import the repository** into Vercel. The framework preset is Vite; the
   defaults (`npm run build`, output `dist`) are correct.

2. **Set the environment variables** — Project Settings → Environment
   Variables, for the Production environment:

       VITE_SUPABASE_URL=https://<your-project-ref>.supabase.co
       VITE_SUPABASE_ANON_KEY=<the anon / public key>

   Both come from Supabase → Settings → API Keys. The anon key is public by
   design: it identifies the project, and row-level security is what protects
   the data. The `service_role` key must never go here — it bypasses RLS
   entirely.

3. **Redeploy.** This step is not optional and not obvious.

## The two things that bite

**Vite inlines `VITE_`-prefixed variables at BUILD time.** They are baked into
the JavaScript bundle when Vercel builds it. Changing one in the dashboard
does nothing until you redeploy — there is no server process to restart.

**How to tell whether it worked:** if the environment variables are missing,
the app does not error. It silently falls back to the in-memory mock and shows
every visitor three seeded letters about someone waking before an alarm. If you
see those on the live site, the variables are not set, or you have not
redeployed since setting them.

**Do NOT mark these variables "Sensitive."** Vercel offers a sensitive type
whose value is write-only. The build container never receives it — it arrives
as an empty string. Vite then inlines `""`, the minifier folds
`Boolean("" && "")` down to `false`, and `isSupabaseConfigured()` ships as a
literal `return false`. The app falls back to the mock, and the dashboard
still shows both variables as set, so nothing looks wrong. This cost a
debugging session on 2026-09-11; the live bundle had
`var Zc=``, Qc=``; function $c(){return !1}` compiled into it.

The anon key belongs in the browser bundle — every visitor's browser has it,
by design, and RLS is the protection. "Sensitive" means "must never reach the
client", which is the opposite of what this key is for. Leave both as regular
variables.

To check which type they are: `npx vercel env ls`. A `Secret` in the type
column is the broken kind; `npx vercel env pull` returning the literal
`[SENSITIVE]` confirms it.

**`vercel.json` must be present.** It rewrites every path to `index.html`.
Without it, `/letter/<slug>` and `/archive` return 404 — and a direct hit is
the only way anyone reaches a share link. This failure exists only in
production; the dev server handles it invisibly.

## In Supabase

- **Site URL** → the Vercel domain. No current flow depends on a redirect URL
  (password auth, email confirmation off), but leaving it as `localhost` is
  what breaks the first feature that does need it.
- **Close sign-ups** — Authentication → Sign In / Providers — but ONLY after
  both accounts exist. Closing them first locks out whoever has not registered
  yet, and the invite flow requires the second person to create an account
  before they can redeem a code. Check Authentication → Users and count the
  rows before flipping it.

## After deploying

Open a share link **on a phone, on a different network** — not a private window
on the same machine. That single action is the only thing that exercises the
rewrite, the build-time environment variables, the anon key, the
`get_public_letter` function and the RLS path together. Each has been verified
alone; the combination has not.

## Come-back emails

A daily Supabase Edge Function emails people whose bond ended and who have not
bonded again. Nothing here is deployed by Vercel: it is Supabase-side, done by
hand, in this order. Replace every `<placeholder>`; never commit a real value.

The sequence is days 1, 3 and 7 after the bond ended, plus two occasions
(25 December and 1 January). The step offsets, the copy and the on/off switch
are rows in `email_templates` and can be edited in the Supabase Table Editor.

1. **Google app password.** Turn on 2-Step Verification for the Gmail account
   that will send (Google Account → Security), then create an app password
   (Google Account → Security → 2-Step Verification → App passwords). Copy
   the 16 characters; Google shows them once.

2. **Link the CLI and set the secrets.** `SUPABASE_URL` and
   `SUPABASE_SERVICE_ROLE_KEY` are provided to Edge Functions by the platform;
   do not set them. Set the other seven:

       supabase link --project-ref <your-project-ref>
       supabase secrets set \
         GMAIL_USER=<your-gmail-address> \
         GMAIL_APP_PASSWORD=<the-16-character-app-password> \
         APP_URL=https://dearjee.vercel.app \
         UNSUBSCRIBE_SECRET=<long-random-string> \
         CRON_SECRET=<another-long-random-string> \
         EMAIL_TIMEZONE=Asia/Kathmandu \
         COME_BACK_LAUNCH_DATE=<YYYY-MM-DD>

   `COME_BACK_LAUNCH_DATE` is the day the cron goes live. A bond that ended
   before it is treated as ending on that day, so nobody gets a burst of
   catch-up emails. `openssl rand -hex 32` makes a good secret. The function
   refuses to run if any of the nine variables is missing.

3. **Run the SQL.** In the SQL Editor, run all of `supabase/schema.sql`, then
   all of `supabase/policies.sql`. Both are idempotent. This creates
   `email_templates`, `email_log`, `email_opt_outs`, `claim_email`, and seeds
   the five templates (existing rows are never overwritten).

4. **Deploy both functions.** Both need `--no-verify-jwt`: the send function
   is guarded by `x-cron-secret`, the unsubscribe function by its signed
   token, and neither is called with a Supabase JWT.

       supabase functions deploy send-come-back-emails --no-verify-jwt
       supabase functions deploy email-unsubscribe --no-verify-jwt

   **Every redeploy of either function must pass `--no-verify-jwt`.** There
   is no `supabase/config.toml` to remember it for you. Without the flag the
   gateway demands a Supabase JWT: the daily cron call (which sends only
   `x-cron-secret`) and every one-click or in-app unsubscribe are rejected
   with 401, silently, and no emails go out.

   To type-check before deploying, `deno check` needs the function's config:

       deno check --config supabase/functions/send-come-back-emails/deno.json supabase/functions/send-come-back-emails/index.ts
       deno check --config supabase/functions/email-unsubscribe/deno.json supabase/functions/email-unsubscribe/index.ts

5. **Smoke test.** The function accepts POST only, so `curl` needs `-X POST`.
   First find each template's id (SQL Editor, or the Table Editor):

       select id, kind, send_after_days, occasion_month, occasion_day
       from email_templates order by kind, send_after_days;

   Then, for each of the five ids, send a preview to yourself with sample
   values (nothing is logged):

       curl -X POST \
         -H "x-cron-secret: <your CRON_SECRET>" \
         "https://<your-project-ref>.supabase.co/functions/v1/send-come-back-emails?preview_to=<your-address>&template=<template-id>"

   Open each in the inbox on Gmail on the web AND the iPhone Mail app. The
   response JSON shows the filled subject, headline, paragraphs and button
   label. Then a dry run, which sends nothing and writes nothing:

       curl -X POST \
         -H "x-cron-secret: <your CRON_SECRET>" \
         "https://<your-project-ref>.supabase.co/functions/v1/send-come-back-emails?dry_run=1"

   It returns `{ "today", "send": [...], "skip": [...] }`: who would be
   emailed and which earlier steps would be skipped. `preview_to` and
   `dry_run` cannot be combined. A real run (no query string) returns
   `{ "today", "sent", "skipped", "failed", "deferred" }`.

6. **Schedule it.** In Supabase → Project Settings → Vault, add two secrets:
   `come_back_function_url` (the full function URL,
   `https://<your-project-ref>.supabase.co/functions/v1/send-come-back-emails`)
   and `cron_secret` (the same value as the `CRON_SECRET` secret). Then run
   `supabase/email-cron.sql` in the SQL Editor. It schedules the job
   `send-come-back-emails` at `15 3 * * *` (03:15 UTC, 09:00 in Nepal).
   Re-running it replaces the job rather than adding a second.

   Add the Vault secrets in the Vault section of the Supabase dashboard, or
   in the SQL Editor:

       select vault.create_secret('<url>', 'come_back_function_url');
       select vault.create_secret('<secret>', 'cron_secret');

   `schema.sql` already enables `pg_cron` and `pg_net`. With a missing Vault
   secret the scheduled command fails, and `cron.job_run_details` shows a
   failed run. After the first scheduled run, check
   `select * from cron.job_run_details order by start_time desc limit 5;`
   (did the SQL command run) and
   `select id, status_code, timed_out, error_msg, created from net._http_response order by created desc limit 5;`
   (what the function answered).

7. **Where to look.**
   - `email_log`: one row per attempt; `status` (`sending`, `sent`, `failed`,
     `skipped`) and `error` (truncated, addresses redacted).
   - `cron.job_run_details`: whether the scheduled SQL command ran (not what
     the function answered).
   - `net._http_response`: the HTTP response of the cron call, e.g.
     `select id, status_code, timed_out, error_msg, created from net._http_response order by created desc limit 5;`
   - Supabase → Edge Functions → Logs for each function.

8. **Undoing things.** To put someone back after an opt-out, delete their row
   from `email_opt_outs`. To pause everything:
   `select cron.unschedule('send-come-back-emails');` (re-run
   `email-cron.sql` to resume).

**Replies go to the Gmail inbox, and every recipient sees that address** as
the sender. Use an address you are content to have strangers write to.
