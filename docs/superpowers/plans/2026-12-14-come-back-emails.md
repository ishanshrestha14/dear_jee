# Come-back Emails Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** When a bond ends, Dear Jee automatically emails each person a
three-step "come back" sequence and, every year after, a Christmas and New
Year email, each with a one-tap link that re-bonds them.

**Architecture:** A pure TypeScript module in `supabase/functions/_shared/comeBack/`
decides who is due what (`selectDue`), fills template copy (`fillTemplate`,
`buildValues`) and signs unsubscribe tokens. It has no runtime imports, so
Vitest and `tsc -b` cover it. A Deno Edge Function, invoked daily by `pg_cron`
through `pg_net`, reads the data with the service role, calls the module,
renders a React Email "keepsake card" and sends it through Gmail SMTP on port
465. A second Edge Function records opt-outs. The app gets a public
`/unsubscribe` route and an `emailRepository`.

**Tech Stack:** Supabase (Postgres, `pg_cron`, `pg_net`, Vault, Edge
Functions on Deno 2), `npm:nodemailer`, `npm:@react-email/components` and
`npm:@react-email/render`, React 19, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-14-come-back-emails-design.md`

## Global Constraints

Copied from `CLAUDE.md` and the spec. Every task includes them.

- **`npx tsc --noEmit` checks nothing.** The type gate is `npm run typecheck`.
  Edge Function code (Deno, `npm:` specifiers) is outside `tsc -b`; its gate
  is `deno check supabase/functions/<name>/index.ts`.
- **Tests are logic-level only.** No component tests, no hook tests, no jsdom,
  no Testing Library, no tests that render the email.
- **Repository methods return `{ data, error }`, never throw, and go through
  `guard()`.** Narrow a `Result` with `=== null` / `!== null`, never truthiness.
- **SQL is idempotent:** `create table if not exists`, `add column if not
  exists`, `drop constraint if exists` before `add constraint`, `create or
  replace`, `drop policy if exists`. Every function has
  `set search_path = public, pg_temp`. A LIVE project exists. **All SQL in
  this plan is unexecuted** until the owner runs it.
- **The three new tables have RLS enabled and NO policies.** Only the service
  role touches them.
- **Design:** never `#FFFFFF` or `#000000`. Email palette: `#FDFBF7` paper,
  `#F4EFE6` linen, `#2C2825` ink, `#C87963` accent, `#D4AF37` gold. App UI
  uses existing Tailwind tokens only; copy class names from existing routes.
- **Components under `src/components/` must not import values from
  `src/data/`.** Routes may.
- **No per-component `prefers-reduced-motion` guards.**
- **Never put a secret in a committed file.** Secrets: `GMAIL_USER`,
  `GMAIL_APP_PASSWORD`, `APP_URL`, `UNSUBSCRIBE_SECRET`, `CRON_SECRET`,
  `EMAIL_TIMEZONE` (`Asia/Kathmandu`), `COME_BACK_LAUNCH_DATE` (`YYYY-MM-DD`).
- **SMTP: `smtp.gmail.com`, port 465, implicit TLS.** Ports 25 and 587 are
  blocked in Edge Functions.
- **Placeholder values reach the email only as React text children.** Never
  `dangerouslySetInnerHTML`; React's escaping is the HTML-escaping the spec
  requires.
- **Only the module's own files are imported inside `_shared/comeBack/`, with
  explicit `.ts` extensions** (Deno requires them).

## Review Focus

The input classes the spec implies that are most likely to bite. Each has a
test in the owning task.

1. **A bond that ends late in the evening UTC belongs to the next day in
   Nepal.** `2026-12-24T19:00:00Z` is 00:45 on 25 Dec in `Asia/Kathmandu`.
   Day counting must use the Nepal date. Test in Task 1.
2. **A bond ending on the holiday itself must not get that holiday's email.**
   With the 1-day first step, one ending the day before does (accepted). Test
   in Task 2.
3. **The owner disables a step mid-sequence.** That step is never sent, the
   later steps still are, and the disabled step is not counted as "overdue"
   for catch-up. Test in Task 2.
4. **A recipient whose name is empty or whitespace.** `{{recipient_name}}`
   counts as a missing value: the email is skipped, never sent as
   "Dear ,". Test in Task 3.
5. **A tampered unsubscribe link** (someone else's id with your token, or a
   truncated token) is rejected. Test in Task 4.

---

## File Structure

| File | Responsibility |
|---|---|
| `supabase/functions/_shared/comeBack/types.ts` | Shared types |
| `supabase/functions/_shared/comeBack/dates.ts` | Calendar-date helpers in a timezone |
| `supabase/functions/_shared/comeBack/selectDue.ts` | Who gets what today |
| `supabase/functions/_shared/comeBack/fillTemplate.ts` | Placeholder filling |
| `supabase/functions/_shared/comeBack/values.ts` | Chapter stats into placeholder values |
| `supabase/functions/_shared/comeBack/token.ts` | Unsubscribe HMAC sign/verify |
| `…/comeBack/*.test.ts` | Vitest, one per module |
| `tsconfig.shared.json` | Puts `_shared/comeBack` under `tsc -b` |
| `supabase/schema.sql`, `supabase/policies.sql` | Tables, seeds, `claim_email`, RLS |
| `supabase/email-cron.sql` | The cron job (run by hand after Vault is filled) |
| `supabase/functions/send-come-back-emails/{index.ts,email.tsx,deno.json}` | Daily sender |
| `supabase/functions/email-unsubscribe/{index.ts,deno.json}` | Opt-out endpoint |
| `public/email/seal.png` (+ `seal.svg` source) | Wax-seal image |
| `src/data/*` | `EmailRepository` |
| `src/routes/Unsubscribe.tsx` | Public unsubscribe page |

**One change from the spec:** the "— Dear Jee" signature is live text
(Caveat with Georgia italic fallback), like the headline, not an image.
Rasterising Caveat to PNG needs a font-to-path toolchain the repo doesn't
have, and the fallback looks right in Gmail. The seal stays an image because
it has no text.

---

### Task 1: Wire the shared module into tsc and Vitest; types and dates

**Files:**
- Create: `tsconfig.shared.json`, `supabase/functions/_shared/comeBack/types.ts`,
  `…/dates.ts`, `…/dates.test.ts`
- Modify: `tsconfig.json` (add reference), `vite.config.ts` (`test.include`)

**Interfaces:**
- Produces, in `types.ts`:

```ts
export type TemplateKind = 'sequence' | 'occasion'
export interface EmailTemplate {
  id: string
  campaign: string
  kind: TemplateKind
  sendAfterDays: number | null
  occasionMonth: number | null   // 1-12
  occasionDay: number | null
  subject: string
  headline: string
  body: string
  buttonLabel: string
  enabled: boolean
}
export interface EndedBond {
  id: string
  lowerId: string | null          // null = that account was deleted
  upperId: string | null
  startedAt: string               // ISO timestamptz
  endedAt: string
}
export type LogStatus = 'sending' | 'sent' | 'failed' | 'skipped'
export interface LogEntry {
  recipientId: string
  bondId: string
  templateId: string
  occurrence: number              // year for occasions, 0 for sequence
  status: LogStatus
  createdAt: string
}
export interface DueEmail {
  recipientId: string
  otherId: string
  bondId: string
  templateId: string
  occurrence: number
}
```

- Produces, in `dates.ts`:
  - `localDate(iso: string, timeZone: string): string`: the `YYYY-MM-DD` of
    that instant in `timeZone`, via `Intl.DateTimeFormat('en-CA', { timeZone })`.
  - `addDays(date: string, days: number): string` for `YYYY-MM-DD` strings
    (UTC arithmetic on a date-only value).
  - `isValidDate(date: string): boolean`, which is true only for a real
    `YYYY-MM-DD` (rejects `2026-02-30`).

- [ ] **Step 1: Add `tsconfig.shared.json`** extending the same strictness as
  `tsconfig.app.json` (`noUnusedLocals`, `noUnusedParameters`,
  `erasableSyntaxOnly`, `verbatimModuleSyntax`, `allowImportingTsExtensions`,
  `noEmit`, `moduleResolution: "bundler"`, `module: "esnext"`), with
  `lib: ["ES2023", "DOM"]` (for `crypto.subtle` and `TextEncoder`), its own
  `tsBuildInfoFile` under `node_modules/.tmp/`, and
  `include: ["supabase/functions/_shared/comeBack"]`. Add
  `{ "path": "./tsconfig.shared.json" }` to the root `tsconfig.json`
  references. Set `vite.config.ts` `test.include` to
  `['src/**/*.test.ts', 'supabase/functions/_shared/**/*.test.ts']`.

- [ ] **Step 2: Write the failing tests in `dates.test.ts`**

```ts
it('takes the Nepal date, not the UTC date', () => {
  expect(localDate('2026-12-24T19:00:00Z', 'Asia/Kathmandu')).toBe('2026-12-25')
  expect(localDate('2026-12-24T18:00:00Z', 'Asia/Kathmandu')).toBe('2026-12-24')
})
it('adds days across a month and year boundary', () => {
  expect(addDays('2026-12-30', 3)).toBe('2027-01-02')
  expect(addDays('2028-02-28', 1)).toBe('2028-02-29')
})
it('rejects impossible dates', () => {
  expect(isValidDate('2026-02-30')).toBe(false)
  expect(isValidDate('2026-12-14')).toBe(true)
  expect(isValidDate('14-12-2026')).toBe(false)
})
```

- [ ] **Step 3: Run `npm test -- dates`.** Expected: FAIL (module not found).
- [ ] **Step 4: Implement `types.ts` and `dates.ts`.**
- [ ] **Step 5: Run `npm test -- dates`.** Expected: PASS.
- [ ] **Step 6: Prove `tsc -b` covers the module.** Temporarily add
  `const x: number = 'a'` to `dates.ts` and run `npm run typecheck`.
  Expected: an error in `dates.ts`. Remove the line and run it again.
  Expected: exit 0.
- [ ] **Step 7: Run `npm test && npm run typecheck && npm run lint`.** All pass.
- [ ] **Step 8: Commit** `feat(email): shared come-back module wired into tsc and vitest`.

---

### Task 2: `selectDue`

**Files:** Create `…/comeBack/selectDue.ts`, `…/comeBack/selectDue.test.ts`

**Interfaces:**
- Consumes: Task 1 types, `localDate`, `addDays`.
- Produces:

```ts
export interface DueInput {
  endedBonds: EndedBond[]
  currentlyBonded: ReadonlySet<string>   // profile ids with an open bond
  optedOut: ReadonlySet<string>
  templates: EmailTemplate[]             // all rows; disabled ones are ignored here
  log: LogEntry[]
  launchDate: string                     // YYYY-MM-DD
  timeZone: string
  today: string                          // YYYY-MM-DD in timeZone
  now: string                            // ISO, for stale 'sending' rows
}
export interface DuePlan { send: DueEmail[]; skip: DueEmail[] }
export function selectDue(input: DueInput): DuePlan
```

The rules, in the order the implementation applies them (spec "Who is due",
plus the occasion threshold fixed in the spec on 2026-12-14):

1. **Pairs.** For each ended bond with both ids non-null, take the most recent
   bond (by `endedAt`) per unordered pair. Drop the pair if either id is in
   `currentlyBonded`. Each remaining pair yields two candidates' recipients,
   one per member, minus any recipient in `optedOut`.
2. **Done.** A (recipient, bond, template, occurrence) is *done* if it has a
   log row with status `sent`, `skipped` or `sending` (a `sending` row whose
   `createdAt` is more than 1 hour before `now` counts as not done). A
   `failed` row is not done.
3. **Sequence start** = later of `localDate(endedAt)` and `launchDate`.
4. **Sequence.** Among *enabled* sequence templates, those with
   `today >= addDays(start, sendAfterDays)` and not done are overdue. If
   several are overdue, the one with the largest `sendAfterDays` is the
   candidate and the others go to `skip`.
5. **Occasion.** An enabled occasion template whose month/day equal
   `today`'s, not done for `occurrence = today's year`, and
   `today >= addDays(start, minEnabledSequenceDays)` (0 if there are no enabled
   sequence templates).
6. **One per recipient.** Per recipient, choose one candidate: occasion beats
   sequence, then the most recent `endedAt`, then `templateId` ascending (a
   deterministic tie-break). The others are neither sent nor skipped.
   **Catch-up skips belong only to the pair whose candidate was chosen**: if a
   pair's sequence candidate lost, its overdue steps stay untouched until it
   wins.

- [ ] **Step 1: Write the failing tests.** Fixture builders: `bond(…)`,
  `tpl(…)`, `log(…)`, and `input(overrides)` defaulting to
  `timeZone: 'Asia/Kathmandu'`, `launchDate: '2026-01-01'`, and the five seeded
  templates (steps at 1/3/7, occasions 12-25 and 1-1). Each test asserts on
  `send` and `skip` as arrays of `{ recipientId, templateId, occurrence }`:
  - `sends step 1 to both members on day 1, nothing on day 0`
  - `counts days from the Nepal date` (ended `2026-03-01T19:00:00Z`, which is 2 March in Nepal: nothing on 2 March, step 1 on 3 March)
  - `a bond that ended before launch gets step 1 one day after launch, then days 3 and 7`
  - `catch-up: on day 5 with nothing logged, sends the day-3 step and skips the day-1 step`
  - `does not resend a sent step; does resend a failed one; treats a 2-hour-old sending row as failed and a 10-minute-old one as in flight`
  - `a disabled step is neither sent nor skipped nor counted for catch-up`
  - `stops when either member is currently bonded, opted out (that recipient only), or deleted (null id)`
  - `only the latest bond between the same pair counts`
  - `Christmas: sends occurrence 2026 on 2026-12-25 to a bond that ended in June, and nothing on the 26th`
  - `Christmas every year: already sent for 2026, due again on 2027-12-25`
  - `no Christmas email for a bond that ended on 25 December; one that ended on 24 December gets it on the 25th, with step 1 deferred to the 26th` and `no New Year email for one that ended on 1 January`
  - `occasion beats a sequence step on the same day; the step is deferred, not skipped, and sent the next day`
  - `one email per recipient per day across two ended bonds: the more recent bond wins`
- [ ] **Step 2: Run `npm test -- selectDue`.** Expected: FAIL.
- [ ] **Step 3: Implement `selectDue`** per the rules above.
- [ ] **Step 4: Run `npm test -- selectDue`.** Expected: PASS.
- [ ] **Step 5: Run `npm test && npm run typecheck && npm run lint`.**
- [ ] **Step 6: Commit** `feat(email): selectDue decides who gets which email today`.

---

### Task 3: `fillTemplate` and `buildValues`

**Files:** Create `…/comeBack/fillTemplate.ts`, `…/comeBack/values.ts`, and a
test file for each.

**Interfaces:**
- Consumes: `EmailTemplate`, `localDate`.
- Produces:

```ts
// values.ts
export interface ChapterLetter {
  senderId: string | null
  receiverId: string | null
  message: string
  createdAt: string
  scheduledFor: string | null
  senderDeletedAt: string | null
  receiverDeletedAt: string | null
}
export interface TemplateValues {
  recipient_name: string | null
  their_name: string | null
  letter_count: string
  first_letter_date: string | null
  chapter_length: string | null
  first_line: string | null
}
export function buildValues(args: {
  recipientId: string
  recipientName: string
  theirName: string | null
  bond: EndedBond
  letters: ChapterLetter[]      // already filtered to bond_id = bond.id
  timeZone: string
}): TemplateValues

// fillTemplate.ts
export type Paragraph = { kind: 'text'; text: string } | { kind: 'quote'; text: string }
export type Filled =
  | { ok: true; subject: string; headline: string; paragraphs: Paragraph[]; buttonLabel: string }
  | { ok: false; reason: 'unknown_placeholder' | 'missing_value'; detail: string }
export const PLACEHOLDERS: ReadonlyArray<keyof TemplateValues>
export function fillTemplate(t: EmailTemplate, v: TemplateValues): Filled
```

Value rules:
- **Delivered** letter: `scheduledFor === null || scheduledFor <= bond.endedAt`.
  `letter_count` is the count of delivered letters, as a string.
- `first_letter_date`: the earliest delivered letter's date in `timeZone`,
  formatted `'14 March'` (`en-GB`, day + long month). `null` if none.
- `first_line`: the earliest delivered letter **not deleted on the
  recipient's side** (`senderDeletedAt` if they sent it, `receiverDeletedAt`
  if they received it). Whitespace collapsed to single spaces. If it's longer
  than 120 chars, cut at the last space at or before 120 and append `…`.
  `null` if none.
- `chapter_length` from `startedAt` to `endedAt`: under 31 days, `'N days'`
  (`'1 day'`); under 365 days, `'N months'` with N = floor(days / 30.44), min
  1 (`'1 month'`); otherwise `'N years'` (`'1 year'`).
- `recipient_name`, `their_name`: trimmed, and `null` if empty.

Fill rules:
- Placeholders are `{{name}}` with name `[a-z_]+`. A name not in
  `PLACEHOLDERS`, or any other `{{…}}` left in the **template** text (such as
  `{{their name}}` with a space), gives `unknown_placeholder`. Scan the
  template, not the output, so a value that happens to contain `{{x}}` is
  inserted literally. That is the owner's typo; the
  sender logs it as `failed`, so fixing the row makes it retry.
- A known placeholder whose value is `null` gives `missing_value`. That is
  deterministic for this chapter; the sender logs it as `skipped`, so it
  never retries.
- `body` splits into paragraphs on blank lines (one or more empty lines);
  each paragraph is trimmed and single newlines become spaces. A paragraph
  that is exactly `{{first_line}}` becomes `{ kind: 'quote' }`; everything
  else is `text`.
- Values are inserted as plain text; nothing is escaped here (React does it).

- [ ] **Step 1: Write the failing tests.**
  - `values.test.ts`:
    - `counts only delivered letters` (a letter scheduled after `endedAt` is excluded)
    - `first_letter_date is the Nepal date, formatted "14 March"`
    - `first_line skips a letter the recipient deleted, but not one only the other side deleted`
    - `first_line cuts at a word boundary under 120 chars and appends …`
    - `chapter_length: 1 day, 30 days, 1 month, 9 months, 2 years`
    - `an empty or whitespace recipient name is null`
    - `no letters: count "0", date and first_line null`
  - `fillTemplate.test.ts`:
    - `fills every placeholder in subject, headline, body and button`
    - `unknown placeholder fails with unknown_placeholder naming it` (cases: `{{nickname}}` and `{{their name}}`)
    - `null value fails with missing_value naming it`
    - `a paragraph that is exactly {{first_line}} becomes a quote`
    - `a value containing <b> and {{x}} is inserted literally and not re-expanded`
- [ ] **Step 2: Run `npm test -- values fillTemplate`.** Expected: FAIL.
- [ ] **Step 3: Implement `values.ts` and `fillTemplate.ts`.**
- [ ] **Step 4: Run `npm test -- values fillTemplate`.** Expected: PASS.
- [ ] **Step 5: Run `npm test && npm run typecheck && npm run lint`.**
- [ ] **Step 6: Commit** `feat(email): template filling and chapter values`.

---

### Task 4: Unsubscribe tokens

**Files:** Create `…/comeBack/token.ts`, `…/comeBack/token.test.ts`

**Interfaces:**
- Produces:
  - `signUnsubscribe(profileId: string, secret: string): Promise<string>`:
    HMAC-SHA256 via `crypto.subtle`, base64url without padding.
  - `verifyUnsubscribe(profileId: string, token: string, secret: string): Promise<boolean>`:
    recomputes and compares in constant time (a byte-wise XOR over
    equal-length arrays; returns `false` on any length mismatch).

- [ ] **Step 1: Write the failing tests:** `round-trips`, `rejects another
  profile's id with this token`, `rejects a truncated token`, `rejects the
  right token under a different secret`, `token is URL-safe (matches
  /^[A-Za-z0-9_-]+$/)`.
- [ ] **Step 2: Run `npm test -- token`.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run `npm test -- token`.** Expected: PASS.
- [ ] **Step 5: Run `npm test && npm run typecheck && npm run lint`.**
- [ ] **Step 6: Commit** `feat(email): signed unsubscribe tokens`.

---

### Task 5: SQL: tables, seeds, `claim_email`, RLS, cron file

**Files:**
- Modify: `supabase/schema.sql` (append a commented section), `supabase/policies.sql`,
  `supabase/reset-test-data.sql`
- Create: `supabase/email-cron.sql`

**Interfaces:**
- Produces tables `email_templates`, `email_log`, `email_opt_outs` with the
  columns in the spec (`email_templates.body` etc. are `text not null`;
  `email_log.status` has a check over the four `LogStatus` values;
  `email_log.error text`, `sent_at timestamptz`).
- Produces
  `claim_email(p_recipient uuid, p_bond uuid, p_template uuid, p_occurrence int) returns boolean`,
  `security definer`, which inserts a `sending` row, or on conflict updates
  the existing row to `sending` with `created_at = now()` **only if** it is
  `failed`, or `sending` and older than 1 hour. It returns whether this call
  holds the claim. `revoke all … from public`; `grant execute … to service_role`.

- [ ] **Step 1: `schema.sql`.** Add:
  - `create extension if not exists pg_cron;` and `create extension if not exists pg_net;`
  - the three tables (`if not exists`), with `email_opt_outs.profile_id`
    referencing `profiles(id) on delete cascade` and `email_log`'s three ids
    referencing `profiles`, `bonds` and `email_templates`, all `on delete cascade`
  - check constraints, each `drop constraint if exists` then `add constraint`:
    `email_templates_kind_known`; `email_templates_kind_fields` (sequence ⇒
    `send_after_days >= 0` and both occasion columns null; occasion ⇒
    `send_after_days` null, month 1-12, day valid for that month allowing
    29 Feb); `email_log_status_known`
  - partial unique indexes `email_templates_sequence_unique`
    `(campaign, send_after_days) where kind = 'sequence'` and
    `email_templates_occasion_unique` `(campaign, occasion_month, occasion_day)
    where kind = 'occasion'`; unique index `email_log_once`
    `(recipient_id, bond_id, template_id, occurrence)`
  - `claim_email` (above)
  - the five seed rows, `insert … on conflict do nothing`, campaign
    `'bond_ended'`, with exactly this copy (paragraphs separated by a blank
    line, written in SQL with `E'…\n\n…'`):

| kind | when | subject | headline | body | button |
|---|---|---|---|---|---|
| sequence | 1 | `{{their_name}}'s letters are still here` | `We kept your letters warm.` | `{{recipient_name}}, your chapter with {{their_name}} just closed. Nothing's lost: all {{letter_count}} letters are right where you left them.` ¶ `If you ever want to pick the pen back up, the next page is blank and waiting.` | `Start a new chapter` |
| sequence | 3 | `The first thing you ever wrote` | `Remember how it started?` | `On {{first_letter_date}}, your chapter with {{their_name}} began like this:` ¶ `{{first_line}}` ¶ `{{letter_count}} letters later, the story paused. It doesn't have to end there.` | `Write the next one` |
| sequence | 7 | `One more note, then we'll be quiet` | `Still here, whenever you are.` | `{{recipient_name}}, your {{chapter_length}} with {{their_name}} is kept safe in your past chapters, whatever you decide.` ¶ `This is the last nudge for a while. If you'd like to begin again, one tap is all it takes.` | `Begin again` |
| occasion | 25 Dec | `Merry Christmas from Dear Jee` | `A letter is a lovely gift.` | `{{recipient_name}}, it's Christmas, and {{their_name}} is one letter away.` ¶ `You wrote each other {{letter_count}} letters. Maybe it's the season for one more.` | `Write to {{their_name}}` |
| occasion | 1 Jan | `A new year, a blank page` | `Happy New Year, {{recipient_name}}.` | `Your chapter with {{their_name}} is still kept safe, all {{letter_count}} letters of it.` ¶ `If there's someone you'd like to write to this year, the pen's right here.` | `Start the year with a letter` |

  The seed's `on conflict` target must be the matching partial unique index
  (`on conflict (campaign, send_after_days) where kind = 'sequence' do nothing`,
  and the occasion equivalent).
- [ ] **Step 2: `policies.sql`.** `alter table … enable row level security`
  for all three. `revoke all on … from anon, authenticated`. No policies.
- [ ] **Step 3: `reset-test-data.sql`.** `delete from email_log;
  delete from email_opt_outs;`, placed before any statement that would
  cascade-delete them. Do not touch `email_templates`.
- [ ] **Step 4: `email-cron.sql`.** A header comment saying it is run by hand
  after the two Vault secrets `come_back_function_url` and `cron_secret`
  exist. Body: `select cron.schedule('send-come-back-emails', '15 3 * * *', $$ … $$);`
  whose command is a `net.http_post` to the Vault URL with headers
  `{"Content-Type":"application/json","x-cron-secret":<vault cron_secret>}`,
  both read from `vault.decrypted_secrets` inside the command. A comment
  explains that 03:15 UTC is 09:00 in Nepal and that re-running replaces the
  job by name.
- [ ] **Step 5: Review the SQL by reading it.** Check that every statement
  is idempotent, that `claim_email` has the `search_path` line, that no
  policy exists for the new tables, and that `$$` quoting nests correctly in
  `email-cron.sql` (use `$cmd$` inside if needed). State in the commit body
  that the SQL is unexecuted.
- [ ] **Step 6: Commit** `feat(email): tables, seeds, claim_email and cron (SQL unexecuted)`.

---

### Task 6: The keepsake email and its seal

**Files:**
- Create: `supabase/functions/send-come-back-emails/deno.json`,
  `…/send-come-back-emails/email.tsx`, `public/email/seal.svg`, `public/email/seal.png`

**Interfaces:**
- Consumes: `Paragraph` from Task 3.
- Produces in `email.tsx`:
  `renderComeBackEmail(p: { subject: string; headline: string; paragraphs: Paragraph[]; buttonLabel: string; joinUrl: string; unsubscribeUrl: string; appUrl: string }): Promise<{ html: string; text: string }>`,
  using `render()` from `@react-email/render`, once for HTML and once with
  `{ plainText: true }`.

- [ ] **Step 1: `deno.json`** with an import map for `react`,
  `@react-email/components`, `@react-email/render`, `nodemailer` (all
  `npm:`, pinned to major versions), and `compilerOptions`
  `{ "jsx": "react-jsx", "jsxImportSource": "react" }`.
- [ ] **Step 2: `seal.svg` and `seal.png`.** The seal from the mockup with no
  letter in it: a `#C87963` circle (r 24 of 54) with a dashed `#F4EFE6` inner
  ring. Export at 108×108 px (2×) with
  `npx --yes @resvg/resvg-js-cli --fit-width 108 public/email/seal.svg public/email/seal.png`.
  Displayed at 54×54.
- [ ] **Step 3: `email.tsx`.** Build it from React Email components to
  match mockup C (`.superpowers/brainstorm/*/content/email-direction.html`,
  the "between" card), with these values:
  - `Body`: background `#F4EFE6`; `Container` max-width 520px.
  - Card `Section`: `#FDFBF7`, radius 8px, padding 26px 22px, centred.
  - `Img` `${appUrl}/email/seal.png`, 54×54, `alt=""`.
  - Headline `Text`: `font-family: Caveat, Georgia, serif; font-style: italic`
    (Caveat isn't italic, so the italic only shows in the fallback), 34px,
    `#2C2825`. `Head` includes an `@font-face` for Caveat from Google Fonts.
  - Text paragraphs: Georgia, 15px, line-height 1.7, `#2C2825`, left-aligned.
    (The mockup's `#4a433d` and `#d9cfc0` aren't palette colours; don't use
    them.)
  - Quote paragraph: Georgia italic, 14px, `#2C2825`, top and bottom border
    `1px dashed #e8e0d2` (`--color-paper-edge`, `src/design/tokens.css:10`).
  - `Button`: `#C87963` background, `#FDFBF7` text, radius 999px, padding
    13px 26px, `href={joinUrl}`.
  - Signature `Text`: `— Dear Jee`, same font stack as the headline, 26px.
  - Footer `Text`: Plus Jakarta Sans → `Helvetica, Arial, sans-serif`, 11px,
    `#8a8078` (`--color-ink-muted`): `You're getting this because a chapter
    of yours on Dear Jee ended.` then a `Link` `Stop these emails` →
    `unsubscribeUrl`.
  - `Preview` text: the first text paragraph, trimmed to 90 chars.
- [ ] **Step 4: Run `deno check supabase/functions/send-come-back-emails/email.tsx`.**
  Expected: no errors.
- [ ] **Step 5: Look at it.** Write a throwaway script in the scratchpad
  that calls `renderComeBackEmail` with the day-3 seed copy (the one with the quote) and sample
  values and writes the HTML to the scratchpad. Open the file in a browser.
  Check the layout against mockup C and that the source contains no
  `#ffffff` or `#000000` (case-insensitive; React Email components add some
  defaults). Don't commit the script.
- [ ] **Step 6: Commit** `feat(email): keepsake card email and seal`.

---

### Task 7: `send-come-back-emails` Edge Function

**Files:** Create `supabase/functions/send-come-back-emails/index.ts`

**Interfaces:**
- Consumes: `selectDue`, `buildValues`, `fillTemplate`, `signUnsubscribe`,
  `localDate`, `isValidDate`
  (imported as `../_shared/comeBack/<file>.ts`), `renderComeBackEmail`, the
  `claim_email` RPC.
- Produces: an HTTP handler. `POST` (from cron) runs the job. Query flags,
  all requiring the header `x-cron-secret`:
  - `?dry_run=1` returns `{ today, send: DueEmail[], skip: DueEmail[] }` as JSON and writes nothing.
  - `?preview_to=<email>&template=<id>` renders that template with fixed
    sample values (`recipient_name: 'Aanya'`, `their_name: 'Ishan'`,
    `letter_count: '42'`, `first_letter_date: '14 March'`, `chapter_length:
    '9 months'`, `first_line: "I'm writing this from the train, and the
    window keeps fogging up…"`), sends it, logs nothing, and returns the
    fill result.

Steps the handler runs, in order:

1. Wrong or missing `x-cron-secret` (constant-time compare): `401`. Any
   required env var missing, or `COME_BACK_LAUNCH_DATE` failing
   `isValidDate`: `500` with a message naming the variable. It never falls
   back to a default.
2. Service-role client (`SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are
   provided by the platform).
3. Load: ended bonds (`ended_at is not null`); profile ids with an open bond
   (`partner_id is not null`); opt-outs; all `bond_ended` templates; log rows
   for those templates.
4. `today = localDate(new Date().toISOString(), EMAIL_TIMEZONE)`; call `selectDue`.
5. Write `skip` entries as `skipped` log rows (`insert … on conflict do nothing`
   via upsert with `ignoreDuplicates`).
6. For each `send` entry, **sequentially**:
   `claim_email` → false means skip it. Then load the recipient's profile
   (name), the other person's profile (current `invite_code`), the bond's
   frozen name for the other person, and the bond's letters (columns from
   `ChapterLetter`). Get the recipient's email with
   `auth.admin.getUserById`. Then `buildValues`, then `fillTemplate`. On
   `missing_value`, update the row to `skipped` with the detail and continue.
   On `unknown_placeholder`, mark it `failed` with the detail and continue.
   Otherwise render with
   `joinUrl = ${APP_URL}/join/${invite_code}` and
   `unsubscribeUrl = ${APP_URL}/unsubscribe?u=${id}&t=${token}`, and send
   through nodemailer (`host: 'smtp.gmail.com', port: 465, secure: true`)
   from `"Dear Jee" <GMAIL_USER>` with both `html` and `text`, plus headers
   `List-Unsubscribe: <${unsubscribeUrl}>, <${SUPABASE_URL}/functions/v1/email-unsubscribe?u=${id}&t=${token}>`
   and `List-Unsubscribe-Post: List-Unsubscribe=One-Click`. Mark the row
   `sent` with `sent_at`, or `failed` with the error message. One failure
   never stops the loop.
7. Respond `200` with `{ today, sent, skipped, failed }` counts. Never log
   email addresses or letter text to the console. Ids only.

- [ ] **Step 1: Implement `index.ts`** per the above.
- [ ] **Step 2: Run `deno check supabase/functions/send-come-back-emails/index.ts`.** Expected: no errors.
- [ ] **Step 3: Run `npm test && npm run typecheck && npm run lint`.** Expected: pass (lint may scan `supabase/`; fix anything it reports).
- [ ] **Step 4: Commit** `feat(email): daily send-come-back-emails function (undeployed)`.

---

### Task 8: `email-unsubscribe` Edge Function

**Files:** Create `supabase/functions/email-unsubscribe/index.ts`, `…/deno.json`

**Interfaces:**
- Consumes: `verifyUnsubscribe`.
- Produces: `POST` only, deployed with `--no-verify-jwt`. It accepts either:
  - JSON `{ profileId, token }` from the app, with CORS headers for
    `APP_URL` and an `OPTIONS` preflight response, or
  - the RFC 8058 one-click form (`List-Unsubscribe=One-Click` body), with
    `u` and `t` in the query string.

  A valid token upserts `email_opt_outs (profile_id)`. Responses: `200 { ok: true }`
  (including when already opted out, and when the profile no longer exists,
  so the endpoint never reveals which ids exist), `400` for missing fields,
  `403` for a bad token, `405` for any other method, `500` if
  `UNSUBSCRIBE_SECRET` is unset.

- [ ] **Step 1: Implement.**
- [ ] **Step 2: Run `deno check supabase/functions/email-unsubscribe/index.ts`.** No errors.
- [ ] **Step 3: Commit** `feat(email): email-unsubscribe function (undeployed)`.

---

### Task 9: App: `emailRepository` and `/unsubscribe`

**Files:**
- Modify: `src/data/types.ts`, `src/data/supabaseRepository.ts`,
  `src/data/mockRepository.ts`, `src/data/index.ts`,
  `src/data/mockRepository.test.ts`, `src/app/App.tsx`
- Create: `src/routes/Unsubscribe.tsx`

**Interfaces:**
- Produces in `types.ts`:

```ts
export interface EmailRepository {
  /** Opts this profile out of every Dear Jee email. Needs no sign-in. */
  unsubscribe(profileId: string, token: string): Promise<Result<true>>
}
```

- Both `create*Repositories` return `email: EmailRepository` as well;
  `index.ts` exports `emailRepository`.
- Supabase adapter: inside `guard()`, call `db.functions.invoke('email-unsubscribe', { body: { profileId, token } })`.
  On `error`, return `fail("That link didn't work. It may have been copied incompletely.")`.
- Mock adapter: empty `profileId` or `token` (after trim) gives the same
  failure message; otherwise `ok(true)`. The mock has no secret, so it cannot
  check the HMAC. This divergence is deliberate, and a comment says so.

- [ ] **Step 1: Write the failing tests** in `mockRepository.test.ts`
  (outside the contract suite, because the Supabase side would need a real
  token): `email.unsubscribe accepts a non-empty token` and
  `email.unsubscribe rejects an empty or whitespace token` (check
  `result.error !== null`).
- [ ] **Step 2: Run `npm test -- mockRepository`.** Expected: FAIL.
- [ ] **Step 3: Implement the interface, both adapters, and the export.**
- [ ] **Step 4: Run `npm test -- mockRepository`.** Expected: PASS.
- [ ] **Step 5: `Unsubscribe.tsx`**, a lazy route registered beside
  `/letter/:slug` (outside `RequireAuth` and outside `AppChrome`), reading
  `u` and `t` with `useSearchParams`. States:
  - missing params: "This link is incomplete."
  - idle: a `PaperTexture` card with the `font-hand` heading "Stop emails
    from Dear Jee?", the `font-letter` line "You won't hear from us again.
    Your letters stay exactly where they are." and a primary `Button` "Stop
    the emails"
  - working: the button is disabled
  - done: "Done. No more emails." / "If you change your mind, the app is
    still here."
  - failed: the repository's error in `ErrorNote`, with the button available
    again

  Copy the layout classes from `PublicLetter.tsx`'s error state.
- [ ] **Step 6: Run `npm test && npm run typecheck && npm run lint && npm run build`.** All pass.
- [ ] **Step 7: Check it in the browser on the mock.** `npm run dev`, open
  `/unsubscribe?u=a&t=b` (idle, then done) and `/unsubscribe` (incomplete).
  Report what you saw. If you can't see the page, say so.
- [ ] **Step 8: Commit** `feat(email): unsubscribe page and emailRepository`.

---

### Task 10: Docs

**Files:** Modify `DEPLOY.md`, `README.md`, `docs/superpowers/backlog.md`

- [ ] **Step 1: `DEPLOY.md`**, a "Come-back emails" section, in the order
  the owner does it:
  1. Turn on Google 2-Step Verification, then create an app password.
  2. `supabase link`; then `supabase secrets set` for the seven secrets
     (give `EMAIL_TIMEZONE=Asia/Kathmandu` and say `COME_BACK_LAUNCH_DATE` is
     the day the cron goes live).
  3. Run `schema.sql`, then `policies.sql`.
  4. `supabase functions deploy send-come-back-emails --no-verify-jwt` and
     `supabase functions deploy email-unsubscribe --no-verify-jwt`.
  5. Smoke test: `curl` with `x-cron-secret` and `?preview_to=<your
     address>&template=<id>` for each of the five templates, then look in the
     inbox (Gmail web and the iPhone Mail app). Then `?dry_run=1`.
  6. Add Vault secrets `come_back_function_url` and `cron_secret`, then run
     `email-cron.sql`.
  7. Where to look: `email_log` (status/error), `cron.job_run_details`,
     Edge Function logs.
  8. Undoing an opt-out: delete the row from `email_opt_outs`. Pausing
     everything: `select cron.unschedule('send-come-back-emails');`.
  9. A warning: replies go to the Gmail inbox, and every recipient sees
     that address.
- [ ] **Step 2: `README.md`** gets a `## Phase 14 — Come-back emails *(complete,
  SQL unexecuted, functions undeployed)*` entry in the existing style. It
  records the first server-side code, the deviation (the signature is text,
  not an image), and the occasion threshold.
- [ ] **Step 3: `backlog.md`.** Under *Notification on delivery*, note that
  the Edge Function, secrets and SMTP plumbing now exist, so the item's
  stated blocker is gone.
- [ ] **Step 4: Commit** `docs: come-back emails deployment and phase record`.
