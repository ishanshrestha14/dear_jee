# Come-back emails: Dear Jee writes to you when a chapter ends

Phase 14. Written 2026-12-14. Phase 13 (vision board) is on the unmerged
`vision-board` branch; this phase does not depend on it.

When a bond ends, Dear Jee emails each person a short, warm, slightly
Duolingo-flavoured sequence inviting them to start a new chapter with the
same person, plus an email on Christmas and New Year's Day every year after.
Every email carries a one-tap link that re-bonds them.

## Why

Mostly to learn. This is the first server-side code the project owns: the
first Edge Function, the first secrets, the first `pg_cron` job, the first
outbound email. It is built as a real feature, though, not a demo. It must work
for any ended bond among many accounts (the app is not limited to two users),
and it must be safe to leave running unattended.

## Goals

- Automatic: nobody presses anything. A daily job decides who is due an email
  and sends it.
- A three-step sequence after a bond ends: days 1, 3 and 7 (changed from 3, 7, 14 at plan review).
- Occasion emails on 25 December and 1 January, **every year, with no end
  date**, until a stop condition below is met.
- The owner controls the words without redeploying, by editing rows in the
  Supabase dashboard. Adding an occasion (Valentine's, say) is adding a row.
- The emails are beautiful: the "keepsake card" direction chosen in
  brainstorming (mockup in `.superpowers/brainstorm/`, direction C).
- One-tap re-bond: the button opens `/join/<code>`, which already exists and
  already survives sign-in and `/setup` (`RequireAuth` carries `from`).
- One-click unsubscribe that needs no sign-in.

## Non-goals

- Emails to people who are currently bonded ("it's Christmas, write them a
  letter"). The tables are generic enough to add this later; nothing is built
  for it now.
- Delivery notifications ("you have a new letter"). That is the separate
  backlog item, *Notification on delivery*, and stays there.
- An in-app admin screen. The Supabase Table Editor is the editing interface.
- An in-app setting to re-subscribe. Undoing an opt-out is a row deletion in
  the dashboard.
- Per-user timezones. There is one sending timezone for everyone.
- A seeding harness or contract tests against Postgres (see CLAUDE.md).

## Anti-goals: it has failed, even if it technically works, if

- anyone gets two emails in one day;
- anyone gets an email after they unsubscribed, re-bonded, or deleted their
  account;
- an email goes out with a literal `{{placeholder}}` in it;
- a job that runs twice, or retries, sends duplicates;
- an email links to a code that cannot work (the other person is bonded to
  someone else or gone).

## Decisions made in brainstorming

| Decision | Choice |
|---|---|
| Trigger | Automatic, daily |
| Sending | Gmail SMTP with an app password, from an Edge Function |
| Who decides who is due | A pure TypeScript function, tested with Vitest (approach 1 of 3) |
| Copy | Rows in a table, edited in the Supabase dashboard |
| Layout | Fixed in code, React Email, "keepsake card" |
| Sequence | 3 steps: days 1, 3, 7 |
| Occasions | 25 Dec and 1 Jan, every year, forever |
| Quoting a letter | Opt-in: a `{{first_line}}` placeholder that a template may use |
| Future email types | Possible later; tables carry a `campaign` column now, nothing else |
| Bonds that ended before launch | Their sequence starts on launch day, as if they had just ended |
| Sending timezone | Nepal, `Asia/Kathmandu` |

### Approaches considered for where the "who is due" decision lives

1. **TypeScript, in a pure module (chosen).** `pg_cron` calls the Edge
   Function daily through `pg_net`; the function reads bonds, templates and the
   log with the service role, and a pure `selectDue(...)` decides. Chosen
   because the trickiest logic (holidays, overlaps, re-bonding, catch-up) is
   then testable under the repo's logic-level-only rule.
2. **SQL.** A `due_emails()` Postgres function. Rejected: the same logic would
   live in SQL that can only be exercised against the live project.
3. **External scheduler** (GitHub Actions / Vercel cron). Rejected: the
   schedule and its secret live outside Supabase, and learning the Supabase
   side is the point.

## Constraints discovered

- **Supabase Edge Functions block outgoing connections on ports 25 and 587.**
  Gmail SMTP must use **port 465 (implicit TLS)**, which is reported to work
  ([limits](https://supabase.com/docs/guides/functions/limits),
  [issue #21977](https://github.com/supabase/supabase/issues/21977)).
- **Gmail app passwords require 2-Step Verification** on the sending Google
  account. Gmail caps sending at roughly 500 recipients/day, which is far
  above what this app needs.
- **The From address is the owner's Gmail.** Every recipient sees it, and
  replies land in that inbox. Display name: `Dear Jee`.
- **Gmail ignores web fonts.** The body falls back to Georgia. Caveat renders
  only in clients that load web fonts (Apple Mail); see Layout.
- **Edge Functions have a 2 s CPU limit per request** (150 s wall clock on
  Free). React Email rendering is cheap, but the function must not do
  per-recipient heavy work such as rasterising text to images.
- **Invite codes rotate on unlink** (`unlink_partner`, `schema.sql:375`) and
  are otherwise stable. The code in an email is read at send time.
- **Supabase serves Edge Function responses on its own domain as
  `text/plain`, not HTML.** So the unsubscribe *page* lives in the React app,
  and the Edge Function only does the POST. (The builder should confirm this
  against current docs; if HTML is allowed, the decision still holds because a
  page in the app matches the app's look.)
- **The mock cannot send email.** Everything server-side is exercised against
  the live project. The client-side unsubscribe call gets a mock
  implementation (below).

## Data

All additions go in `supabase/schema.sql` and `supabase/policies.sql`,
idempotent as CLAUDE.md requires. All three tables have **RLS enabled and no
policies**: the client never reads or writes them. Only the service role (the
Edge Functions) touches them. That also means **no repository methods and no
mock parity** for the tables themselves.

### `email_templates`

| column | type | notes |
|---|---|---|
| `id` | uuid pk | |
| `campaign` | text not null | `'bond_ended'` for everything in this phase |
| `kind` | text not null | `'sequence'` or `'occasion'` (check constraint) |
| `send_after_days` | int | required for `sequence`, null otherwise |
| `occasion_month`, `occasion_day` | int | required for `occasion`, null otherwise; validated as a real date |
| `subject`, `headline`, `body`, `button_label` | text not null | may contain placeholders |
| `enabled` | boolean not null default true | the owner's on/off switch |
| `created_at` | timestamptz | |

Check constraints enforce the kind/column pairing. Unique on
`(campaign, send_after_days)` for sequence rows and on
`(campaign, occasion_month, occasion_day)` for occasion rows.

**Seeded** in `schema.sql` with `insert ... on conflict do nothing`: the three
steps and the two occasions, with first-draft copy written in the keepsake
voice. Re-running the file never overwrites the owner's edits.

**`body` format:** plain text, with blank lines separating paragraphs. No HTML
in the table, so nothing typed in the dashboard can break the layout or inject
markup. Placeholder values are HTML-escaped when rendered.

### Placeholders

| placeholder | value |
|---|---|
| `{{recipient_name}}` | the recipient's current `profiles.full_name` |
| `{{their_name}}` | the other person's name as frozen on the bond (`lower_name` / `upper_name`) |
| `{{letter_count}}` | letters in that chapter |
| `{{first_letter_date}}` | date of the chapter's first letter, e.g. "14 March" |
| `{{chapter_length}}` | e.g. "9 months", from `started_at` to `ended_at` |
| `{{first_line}}` | the opening of the chapter's first letter, trimmed to ~120 characters at a word boundary |

**Which letters count** (`{{letter_count}}`, `{{first_letter_date}}`,
`{{first_line}}`): letters whose `bond_id` is that bond and that were actually
delivered, meaning not a scheduled letter that `unlink_partner` cancelled.
Deletions don't change the count; it's the chapter's history, not what each
person still keeps.

**An unknown placeholder, or one with no value (e.g. `{{first_line}}` in a
chapter with no letters), fails that email, and it is never sent.** That is the
anti-goal above made concrete. An unknown placeholder is the owner's typo, so
it is logged `failed` and retried once the row is fixed. A missing value is a
fact about that chapter, so it is logged `skipped` and never retried.

**`{{first_line}}` must skip any letter the recipient has deleted from their
side** (`receiver_deleted_at` / `sender_deleted_at`, whichever is theirs).
Quoting back a letter someone chose to delete is the worst version of this
feature.

### `email_log`

One row per (recipient, bond, template, occurrence). The occurrence is the
year for occasion rows and `0` for sequence rows. A **unique index** on those
four columns makes a second run on the same day, or a retry, unable to send
twice. Columns also carry `status` (`'sending' | 'sent' | 'failed'`),
`error text`, `created_at`, `sent_at`.

Send protocol: insert the row as `sending` (the claim; a conflict means
someone else has it, so skip), send, then update to `sent` or `failed`. A
`failed` row is retried on the next run by updating it back to `sending`. A row
stuck in `sending` for more than an hour is treated as failed.

### `email_opt_outs`

`profile_id uuid primary key references profiles on delete cascade`,
`opted_out_at timestamptz`. A row means "send this person nothing, ever, from
any campaign". This is a separate table rather than a column on `profiles`, so
`profiles` policies, the `Profile` type and the mock are untouched.

## Who is due (the pure module)

`selectDue(input, today)` takes plain data and returns a list of
`{ recipientId, bondId, templateId, occurrence }`. It has **no imports**: no
Deno, no Supabase, no React. Inputs: ended bonds with both member ids and
timestamps, which profiles are currently bonded, opted-out ids, deleted ids,
enabled templates, and the existing log. `today` is a calendar date in the
sending timezone.

Rules, each of which gets tests:

1. **Eligible pair.** For recipient R and other person O, only the most recent
   bond between them counts. It must be ended, R and O must both still exist,
   **neither may be currently bonded to anyone**, and R must not be opted out.
   Both members of an ended bond are recipients, each inviting the other back.
2. **Sequence.** A bond's *sequence start* is the later of its end date and
   the launch date (`COME_BACK_LAUNCH_DATE`). So a bond that ended before this
   feature shipped gets all three steps counted from launch day, in order,
   not one catch-up email. A step is due when
   `today >= sequence_start + send_after_days` and
   it has not been logged. **Catch-up:** if several steps are overdue (the job
   missed days), send only the latest one and mark the skipped ones as skipped
   (logged, never sent). Nobody gets a burst.
3. **Occasion.** Due only on its exact date, at most once per year per pair.
   A missed day means that year's occasion is skipped. An occasion counts only
   once `today >= sequence_start + the smallest enabled step offset` (1 day
   with the seeded rows), so a bond ending on Christmas Day gets no Christmas
   email that year. With a 1-day first step, a bond ending on Christmas Eve
   does get one the next morning; the owner accepted that when choosing 1/3/7.
   Raising step 1's offset in the dashboard widens the gap.
4. **One email per recipient per day, across all pairs.** If several are due:
   occasion beats sequence, the most recently ended bond beats older ones, and
   whatever loses is **deferred** to a later run, not dropped, except a losing
   occasion, which is gone for that year (rule 3).
5. **Stopping is implicit.** Each rule above is re-evaluated daily, so
   re-bonding, opting out or deleting an account stops everything from the
   next run on. Nothing has to be cancelled.

Placeholder rendering (`fillTemplate(template, values)`) is pure too, lives
next to `selectDue`, and is tested for unknown and empty placeholders and for
escaping.

## Edge Functions

Under `supabase/functions/`. Shared code in `supabase/functions/_shared/`.

### `send-come-back-emails`

- Invoked by `pg_cron` through `pg_net`. Authenticated by a shared secret
  header (`CRON_SECRET`), compared in constant time. Deployed with JWT
  verification off, because the secret is the auth.
- Reads the inputs with the service-role client, calls `selectDue`, then for
  each due item looks up the recipient's email (`auth.admin.getUserById`) and
  the other person's **current** invite code, fills the template, renders the
  card, sends, and logs.
- Query flags for the owner, both also behind `CRON_SECRET`:
  - `?dry_run=1` returns what would be sent today, as JSON, and sends and logs
    nothing.
  - `?preview_to=<email>&template=<id>` sends one rendered template to that
    address using sample values, and logs nothing. This is how copy gets
    checked in a real inbox.
- Headers on every email: `List-Unsubscribe` (the one-click POST URL only:
  RFC 8058 wants a single URI, the POST target; the footer link in the body
  still points to the app's unsubscribe page) and
  `List-Unsubscribe-Post: List-Unsubscribe=One-Click`.

### `email-unsubscribe`

- `POST` with `{ profileId, token }`, where the token is an HMAC-SHA256 of the
  profile id under `UNSUBSCRIBE_SECRET`. It never expires. On success it
  upserts into `email_opt_outs`. Also accepts the RFC 8058 one-click POST
  form.
- **No GET side effect.** Mail scanners prefetch links; a GET that
  unsubscribed would opt people out silently.

### Secrets (`supabase secrets set`)

`GMAIL_USER`, `GMAIL_APP_PASSWORD`, `APP_URL` (`https://dearjee.vercel.app`),
`UNSUBSCRIBE_SECRET`, `CRON_SECRET`, `EMAIL_TIMEZONE` (`Asia/Kathmandu`),
`COME_BACK_LAUNCH_DATE` (`YYYY-MM-DD`, set once when the job first goes live;
a missing or malformed value makes the function refuse to run, not default).

## Scheduling

`pg_cron` and `pg_net` are enabled with `create extension if not exists`.
The cron job's SQL lives in a **separate file, `supabase/email-cron.sql`**,
not in `schema.sql`. It reads the function URL and `CRON_SECRET` from Supabase
Vault, which the owner fills in by hand first, so no secret is committed.
`cron.schedule` with a fixed job name replaces itself on re-run, so the file is
idempotent. It runs once a day at **03:15 UTC, which is 09:00 in Nepal**
(UTC+5:45, no daylight saving). `today` is computed in `EMAIL_TIMEZONE`, not
UTC. At 03:15 UTC the two agree on the date, but the code must not rely on
that.

## Layout: the keepsake card

React Email components, rendered in the Edge Function. Structure (mockup C):

- linen `#F4EFE6` background; a `#FDFBF7` paper card, centred, ~520px max
- a wax-seal image at the top (static PNG)
- **headline** from the template, set as live text in
  `font-family: Caveat, Georgia, serif` with Georgia italic as the visible
  fallback. Rendering a per-template headline as an image would mean
  rasterising text in the function, which the CPU limit rules out. Apple Mail
  shows Caveat (loaded via `@font-face`); Gmail shows Georgia italic.
- body paragraphs in Georgia, `#2C2825`
- if the template uses `{{first_line}}`, it renders as the dashed-rule quote
  block from the mockup
- a pill button, `#C87963` on `#FDFBF7`, label from `button_label`, linking
  to `APP_URL/join/<code>`
- a static "— Dear Jee" signature image in Caveat
- footer: why you got this, and "Stop these emails"

Static images live in the app's `public/email/` and are served from
`APP_URL`. Palette rules from CLAUDE.md hold: no `#FFFFFF`, no `#000000`.
Every image has `alt` text, since many clients block images by default.

## The app side

- New public route **`/unsubscribe`**, outside `RequireAuth`, like
  `/letter/:slug`, reading `?u=&t=`. It shows a paper card ("Stop emails from
  Dear Jee?") and one button. The button calls the unsubscribe function and
  then shows a quiet confirmation. A bad token shows a calm error, not a stack
  trace.
- The call goes through the data layer. A new
  `emailRepository.unsubscribe(profileId, token)` returns `{ data, error }`
  and goes through `guard()`. The Supabase adapter uses
  `supabase.functions.invoke`. The mock adapter accepts any token and returns
  success, so the page is clickable on the mock. `src/data/index.ts` chooses
  between them, as for every other repository.

## Tests

Logic-level only, per CLAUDE.md. `selectDue` and `fillTemplate` get the tests:
every rule above, Christmas and New Year across a year boundary, a bond that
ended before the launch date (three steps from launch, in order), a bond that
ended on the 24th, the same pair bonded twice, catch-up after missed days, one
email per day across two ended bonds, opt-out, re-bond with a third person,
deleted account, unknown and empty placeholders, HTML escaping, and
`first_line` skipping a deleted letter.

## Docs and housekeeping

- `DEPLOY.md`: a "Come-back emails" section covering the Google app password,
  `supabase secrets set`, deploying both functions, Vault entries, running
  `email-cron.sql`, `dry_run` and `preview_to`, and how to undo an opt-out.
- `README.md`: a Phase 14 entry.
- `docs/superpowers/backlog.md`: note that the first server-side code now
  exists, which lowers the cost of *Notification on delivery*.
- `supabase/reset-test-data.sql`: clear `email_log` (and `email_opt_outs`).
- `.gitignore`: add `.superpowers/`.

## Left to the builder

- **Where the pure module lives so that Vitest, `tsc -b` and the Supabase
  bundler can all reach it.** Vitest includes `src/**/*.test.ts` only, and
  `tsconfig.app.json` includes `src` only. The options: put it in
  `src/lib/comeBack.ts` and import it from the function by relative path
  (confirm the CLI bundles files outside `supabase/functions/`), or put it in
  `_shared/` and widen the Vitest include and add a tsconfig reference.
  Whichever is chosen, `npm run typecheck` must cover it.
- The SMTP client for Deno (one that supports implicit TLS on 465), and how
  React Email is imported (`npm:` specifiers).
- The exact first-draft copy for the five seeded rows.
- The seal and signature PNGs.
