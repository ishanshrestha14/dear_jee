# Unslop pass — audit, direction and screen plan

**Date:** 2026-11-09
**Status:** proposal. Not committed, not implemented. Nothing in `src/` has
been edited.
**Brief:** `UNSLOP.md` (repo root), Phases 0–3.

## How this was produced, and what it can't see

- I read `CLAUDE.md`, `PRD.md`, the README's open decisions, the backlog,
  the five named specs, everything in `src/design/`, every route and every
  component.
- **I cannot see the rendered page.** No browser tooling is available in this
  session (Playwright isn't installed, and the brief says not to install
  anything into the project). Every finding comes from reading the code. The
  sizes are worked out from Tailwind classes, not measured, in the same way the
  2026-09-10 responsive audit worked them out. The contrast ratios were
  computed from the hex values in `tokens.css` with the WCAG formula.
- Unslop severity read: **light slop.** The direction already exists and is
  good. The paper, the hand-set names, the one accent and the fold all belong
  to this product. So this is polish mode: fix what the audit finds, take the
  direction from the existing brand, and don't invent a new look.

---

## Phase 0 — what is actually on screen

**Palette in use.** `paper-app` ground, `paper-letter` for every surface,
`paper-edge` for every hairline, `ink-ui`, `ink-muted` and `ink-letter` for
text. `accent` covers primary buttons, error text, destructive confirms,
"Send to…", "Edit", the unread dot, the selected date, input focus borders
and nearly every hover. `accent-soft` marks the selected font and date
hovers. **`accent-gold` is declared and used nowhere.**

**Contrast, computed:**

| Pair | Ratio | Used for |
|---|---|---|
| `ink-ui` on `paper-letter` | 12.76 | headings, input text |
| `ink-muted` on `paper-app` | 3.74 | the recorded decision |
| `ink-muted` on `paper-letter` | **3.37** | most muted text actually sits on paper-letter, so it is lower than the recorded figure |
| `accent` on `paper-letter` | **2.88** | every error message, every destructive confirm link |
| `paper-app` on `accent` | **3.19** | the label on every primary button |
| `ink-ui` on `accent` | 4.43 | (unused) |
| `paper-edge` on `paper-letter` | 1.14 | every border, the fold crease, the input outline |

**Quiet states** (all present, and mostly well written): "One moment…",
"Opening the post…", "Opening the letter…", "Loading more letters…", the empty
inbox both linked and unlinked, the empty archive, no past chapters, an empty
chapter, the ended-bond notice, held letters ("Unsent"), scheduled letters, a
bond-cancelled scheduled letter, a stale edit link, the draft-restore notice,
JoinPartner working/linked/failed/already linked, the public letter
unavailable, NotFound, and the RequireAuth error.

**Inventory:**
- **Emoji:** `💌` in four toasts (`Inbox.tsx:131`, `Inbox.tsx:494`,
  `Archive.tsx:126`, `Chapter.tsx:175`). `❤️` in two footers (`Layout.tsx:54`,
  `PublicLetter.tsx:49`). `📅` in the scheduled meta line (`Inbox.tsx:277`).
- **Uppercase:** `LetterSheet.tsx:63` (the postmark pill) and
  `DatePicker.tsx:84` (weekday initials).
- **`tracking-*`:** both of those, plus `tracking-wide` on six small muted
  lines: `LetterCard.tsx:50`, `Inbox.tsx:176,196,259,275`, `Chapters.tsx:58`,
  `Settings.tsx:75`.
- **`rounded-full`:** 23 uses. These are every primary button, the font picker
  chips, the time input, the toast, the close button, the four icon buttons,
  date cells, the postmark, the unread dot and the scroll-to-top button.
- **Shadows:** `shadow-letter` on every PaperTexture. `shadow-letter-lifted`
  appears on card hover, on five buttons' hover, on the toast and on
  scroll-to-top.
- **Hover motion:** `whileHover scale 1.08` on the modal's close button and
  `scale 1.1` on its four footer icons (`LetterModal.tsx:162,207,231,242,253`).
- **Focus:** the only explicit focus-visible ring is on `LetterCard`. Inputs
  replace their outline with a `paper-edge`→`accent` border change (about
  2.9:1). Every other control falls back to the browser's default outline.
- **Not present, although the brief assumes them:** Settings has **no delete
  account control and no invite link**. The invite link only appears in the
  unlinked empty inbox. See open question Q8.

---

## Phase 1 — audit

Each entry gives screen/component · problem · why it matters · fix.

### Critical

**C1. Errors are written in a colour that fails contrast.**
`accent` on paper is **2.88:1**. Every `role="alert"` message uses it:
ComposeLetter, AuthScreen, SetupProfile, Settings, RequireAuth, and the
page-level errors in Inbox, Archive, Chapter and Chapters. These are the
messages a person *must* read: "The letter could not be sent." This is a
different case from the recorded `ink-muted` decision, which covers peripheral
dates and counts. **Fix:** error text in `ink-ui`, marked as an error by its
structure rather than its colour: a 2px `accent` rule on its left edge and the
copy itself. The colour still signals; the words carry the meaning.

**C2. The same colour means "do this", "danger" and "hover".**
A filled accent pill is Save, Send, Continue and **End this bond**
(`Settings.tsx:102`). An underlined accent link is "Send to Jee" *and* "Delete"
in the same held-letter row (`Inbox.tsx:209,223`). Every link turns accent on
hover. So accent no longer means "the thing to tap", and the irreversible
action looks exactly like the routine one. **Fix:** the button hierarchy in
Direction §6. Accent fill is for the primary action only. A destructive action
never uses accent. It is `ink-ui` text, set apart, and its confirm copy names
the consequence.

**C3. Inputs under 16px make iOS Safari zoom on focus.**
Every form field is `text-sm` (14px): email and password, setup name, settings
name, the share `<select>` and the time input (`text-xs`). On an iPhone,
focusing any of them zooms the page in and leaves it zoomed. It's the first
thing a new person does in the app, on the device they're most likely to use.
**Fix:** inputs at 16px (`text-base`) with a 44px height. The compose
textarea (17px) and salutation (18px) are already safe.

### High

**H1. Tap targets.** The responsive audit's findings still stand, and the
reactions phase added a fifth control at the same size. The modal's footer
icons are `p-1.5` + 18px ≈ **30px**. Close is 32px. Close sharing is about
32px. Every underlined text link (Cancel, Back, Archive, Past chapters, Need an
account?, Start fresh, Edit, Delete, "Thanks, I know") is **16–20px** tall.
The font chips are fine (`py-3`). The compose Cancel and Send sit 16px apart,
and Cancel is 16px tall. **Fix:** every interactive element gets a ≥44×44px hit
box (`min-h-11`, `inline-flex items-center`, and padding rather than visible
size, so the type stays small and quiet).

**H2. The mobile text column is narrow.** At 375px the letter loses `main px-6`
(24) + paper `p-8` (32) + LetterSheet `px-2` (8) on each side. That leaves
**247px**, about 30 characters of Lora at 17px. The modal and the public page
land at 263px. Letters are long-form, and ~30 characters a line is a newspaper
column. **Fix:** on mobile, page padding 16, paper padding 24, no extra
LetterSheet inset. That gives **295px**, about 36 characters. Desktop is
unchanged (`sm:p-12`, `sm:px-6`).

**H3. The close button can sit on top of the salutation.** `LetterModal.tsx:164`
puts close `absolute right-6 top-0` inside the content box, on the salutation's
line. A salutation can be up to 60 characters (`MAX_SALUTATION_LENGTH`), and at
18px it runs underneath the button on a phone. This is the responsive audit's
finding 4, still open after the button moved. **Fix:** reserve the space. Give
the salutation line a right padding equal to the button's hit box, or move
close into the overlay's top-right corner, outside the paper.

**H4. Destructive confirms are unclear.**
- Scheduled: "Cancel permanently?" followed by buttons **[Cancel] [Keep it]**
  (`Inbox.tsx:294-311`). "Cancel" could mean cancel the letter or cancel the
  question.
- Modal: "Delete this letter permanently?" followed by **[Delete] [Cancel]**.
  It works, but it's a different vocabulary from the "Keep it" and "Keep
  writing" used elsewhere.
- Trash sits in the same 30px icon row as Archive, the same size and colour, a
  16px gap apart.

**Fix:** one confirm pattern everywhere. A sentence that says what will happen,
then **[Verb the noun]** and **[Keep it]**. Delete moves to the opposite end of
the modal's action row from Love, Share and Archive.

**H5. The pasted-URL card snippet.** `break-words` landed on the body in
`LetterSheet`, but **`LetterCard`'s snippet still has none**. 140 unbroken
characters push a 375px card sideways. The responsive audit named this as the
lower-risk case. **Fix:** `break-words` on the snippet.

**H6. The primary button label fails contrast.** Cream on accent is
**3.19:1**, under AA's 4.5 for 14px text. This is a palette-level judgment
like the `ink-muted` decision, so it's open question Q4. I haven't decided it.

### Medium

**M1. Column widths keep moving under the wordmark.** The header and inbox use
768px (`max-w-3xl`). The letters and compose use 600. Settings uses 480.
Auth, setup, join and share use 420. Each route change moves the paper's left
edge, and the wordmark is aligned to none of them. Decision Q5.

**M2. The postmark pill** (`LetterSheet.tsx:63`): 11px, weight 600, uppercase,
0.13em tracking, `rounded-full`. It's the one uppercase tracked label on the
most important surface, and the only weight-600 text in the app. The spec
called for "the date as a postmark". What shipped reads as a status badge. See
Judgment J2.

**M3. Six small labels carry `tracking-wide`.** "Unsent · 2", "Scheduled · 1",
"Your bond", the card date, the held and scheduled meta, and the chapter meta.
They're sentence case, so this is minor, but tracking on muted 12px text is
the mildest form of the uppercase-label tell. **Fix:** no tracking, and
`tabular-nums` on dates and counts.

**M4. Hover scaling on the modal's icon buttons.** `scale 1.1` on hover is the
"moves more than a few pixels" tell, and five buttons growing under the cursor
is busier than anything else on the reading surface. **Fix:** a colour step on
hover (`ink-muted` → `ink-ui`), and keep the tap scale at 0.97.

**M5. The hover "glow".** Primary buttons pick up `shadow-letter-lifted` (a
44px warm blur) on hover. On a terracotta pill that reads as a coloured halo,
which is the AI-generated look. See Judgment J3.

**M6. Held and scheduled items are flat bordered rectangles.**
`rounded-letter border bg-paper-letter`, with no texture and no shadow. This is
the one place the paper metaphor breaks, because they look like form rows. The
dashed border on scheduled letters is a good idea (not yet real) and should be
kept. See Direction §Signature.

**M7. "Unsent" means two different things.** The Inbox section "Unsent · N" is
*held* letters, written with no bond. The Compose notice "Unsent, from 3
October" is a *draft* that has never been sent anywhere. Someone with both sees
the same word for two different objects. **Fix:** rename one. Proposal: the
held section becomes "Waiting for someone" or "Not sent yet", and the draft
notice becomes "Picked up where you left off, 3 October". This is copy only,
and open question Q6.

**M8. The archive has two names.** The link says "Archive", the modal button
says "Archive this letter", the page title says "Kept" and the empty state
says "Nothing kept here yet". **Fix:** choose one. "Kept" is the warmer word
and fits the keepsake framing. Open question Q7.

**M9. Scroll-to-top is the loudest object on a scrolled inbox.** An
accent-filled circle with the lifted shadow, using a hand-drawn SVG with
stroke 2 rather than a Lucide icon. It's a utility, not the primary action.
At 375px it also overlaps a long toast: the toast is centred at `bottom-8`
and ≈340px wide, and the button sits at `bottom-6 right-6`. **Fix:** a
paper-letter surface with a hairline, an `ink-muted` Lucide `ArrowUp` at
18/1.5, and raise it above the toast while a toast is showing (or offset the
toast).

**M10. Focus states are inconsistent.** One explicit ring (LetterCard). The
inputs' focus border is ~2.9:1. Everything else gets the browser's outline,
which is blue on Chrome, on cream. **Fix:** one `focus-visible` ring, 2px
`ink-ui` at 2px offset, applied through the shared button and link styles.
(Accent would be 2.88:1 against paper, under the 3:1 that non-text indicators
need.)

**M11. Page titles use mixed sizes.** "Kept" and "Past chapters" are
`font-hand text-3xl`. "You", "Dear Jee" (auth) and "What should they call
you?" are `text-4xl`. **Fix:** one title size for page titles and a larger one
only for the onboarding headline. See Direction §2.

**M12. The two halves of the time and date control don't match.** DatePicker
uses `rounded-letter` (14px) and the time input is a `rounded-full` pill at
12px text. Side by side they read as two different components. The native
checkbox for "Schedule for later" is unstyled and about 13px. **Fix:** both at
the control radius. The checkbox becomes a 44px row with an `accent-color`
native checkbox (no new colour; it's the existing accent).

### Low

**L1. Icon sizes and strokes vary:** 15, 16 and 18px; stroke 2 by default,
2.25 on close. **Fix:** 18/1.5 for standalone icon buttons, 16/1.5 inside a
labelled button.

**L2. Font weights loaded but unused.** `@fontsource/plus-jakarta-sans/600`
is used only by the postmark, and `@fontsource/caveat/600` isn't used at all.
If J2 drops the 600, both imports can go from `fonts.ts`, which is a small win
for the public route's first load.

**L3. Exclamation marks and a trailing period.** "Link copied!" (see J1).
"Saved." in Settings should be "Saved". "Welcome back." under the auth
wordmark is a greeting. Proposal: keep the sign-up line "Letters, for the two
of you." for both modes, and keep its full stop because it reads as prose in
`font-letter`.

**L4. The clickable toast doesn't look clickable.** "New letter from Jee"
scrolls to the top when tapped, but it's styled exactly like the inert one.
**Fix:** a trailing `ArrowUp` 16/1.5 in `ink-muted` on the clickable variant
only.

**L5. The nav has no current-page state.** "Write a letter" and "You" look the
same on every route. **Fix:** `aria-current="page"` plus `ink-ui` text for the
current link. No pill and no underline bar.

**L6. ShareModal has no focus trap.** It has Escape but no Tab containment, so
Tab can walk into the LetterModal underneath. Keyboard behaviour is meant to
stay intact; this is an existing gap worth closing in the same pass, and it
reuses LetterModal's approach.

**L7. The two backdrops blur differently.** LetterModal uses
`backdrop-blur-sm` and ShareModal uses `backdrop-blur-[2px]`. **Fix:** one
value.

### Kept on purpose (checked, not findings)

The texture and its 3.5% opacity. The warm two-layer shadow tokens. The
`layoutId` grow from card to modal (spring damping ratio ≈0.9, so effectively
no overshoot). Caveat for names and the signature. The font picker showing
each face in itself. The dashed border on scheduled letters. Every loading
string. The empty-state copy. `break-words` on the letter body. `ink-muted` at
3.74 for peripheral text. The fold at bottom-left. PublicLetter and NotFound
being motion-free.

---

## Judgment calls — for you, not decided here

**J1. Emoji in toasts and the footer.**
- *For keeping `💌`:* the PRD names that exact string. It's a toast, which is
  the most ephemeral surface in the app, and the person is about to paste the
  link into WhatsApp, where 💌 is native. The `❤️` footer is a signature, a
  personal mark rather than interface decoration.
- *Against:* they're the only emoji left in the interface, and they render
  differently on every platform (a glossy Apple heart beside hand-set Caveat).
  "Link copied! … 💌" also carries the app's only exclamation mark. The
  scheduled-line `📅` has no PRD backing and duplicates the word "Arrives".
- *Recommendation, if you want one:* drop `📅` (the text says it). Make the
  toast "Link copied. Send it to them on WhatsApp", and make "New letter from
  Jee" plain. Keep the footer `❤️` as your signature, or replace it with the
  word: "Made with love by Pin3appl3ishan".

**J2. The uppercase postmark and the DatePicker weekdays.**
- Postmark, option A (recommended): a plain date, right-aligned under the
  signature, `font-ui text-xs text-ink-muted tabular-nums`, sentence case.
  This is what the PRD actually asked for ("the date in small, muted text").
- Option B: keep the postmark idea with a real postmark's vocabulary. A thin
  hairline rule above the date, the date at 12px, normal case and weight, no
  pill.
- Weekdays: `S M T W T F S` at 10px uppercase. Proposal: two-letter sentence
  case (`Su Mo Tu We Th Fr Sa`) at 12px with no tracking. That's readable, and
  it removes the two ambiguous S/T pairs at the same time.

**J3. The "soft, warm glow" on hover.** The PRD asks for it, and today it's
`shadow-letter-lifted` on a terracotta pill. I think it reads as
AI-generated, because a halo is the effect the slop catalogue lists first.
Quieter alternative: on hover the button gets `shadow-letter` (the small
resting shadow, so it lifts a millimetre off the desk), and a 0.98 press. Cards
keep `shadow-letter-lifted` on hover: a card is paper being picked up, which is
the PRD's intent applied where it's physical.

---

## Phase 2 — direction

### In five lines

- **Product.** Letters between two people who live apart: written slowly,
  delivered quietly, kept.
- **Character.** Intimate, unhurried, a little worn. The words are warm and
  the chrome stays out of the way.
- **World.** A writing desk: cream paper, faded ink, a pencil margin note,
  the crease where a letter was folded to fit its envelope.
- **Moments.** The open letter (reading and public) and the letter being
  written. Nowhere else gets richness.
- **Signature.** Paper that remembers how it was handled: folded, creased,
  turned over. The dog-ear is the first instance of it, and there won't be a
  second, unrelated gimmick.

### 1. Token roles

| Token | Role | Never |
|---|---|---|
| `paper-app` | the desk: page ground. Also the **reverse of the paper** (the fold's flap, and pending items under §Signature) | text |
| `paper-letter` | the paper: letters, cards, panels, the toast | page ground |
| `paper-edge` | hairlines, dividers, input outlines, creases | text, fills of large areas |
| `ink-letter` | the words people wrote: body, salutation, snippets | chrome |
| `ink-ui` | chrome text that must be read: headings, labels, errors, destructive actions, input text | letter body |
| `ink-muted` | peripheral chrome only: dates, counts, helper text, quiet links at rest | errors, instructions, anything you must read to proceed |
| `accent` | **the primary action on a screen** (one per screen), the unread mark, the current selection (font, date) | errors, destructive actions, generic hover, text on paper |
| `accent-soft` | the selection fill behind a chosen chip or date | text |
| `accent-gold` | **reserved, unused.** The parked letter-themes branch uses it for the "Sealed" ornament. Giving it a chrome job now would collide with that later | anything, until themes ship |

Hover for quiet links: `ink-muted` → `ink-ui` (darker, not more coloured).
Accent appears on hover only for things that are already accent.

### 2. Type scale

| Role | Face | Size / line | Weight | Uses |
|---|---|---|---|---|
| meta | `font-ui` | 12/16 | 400 | dates, counts, word count, helper text |
| chrome | `font-ui` | 14/20 | 400, 500 for buttons | links, labels, buttons, toast, notices |
| field | `font-ui` | 16/24 | 400 | every input and select (C3) |
| name | `font-hand` | 24 | 400 | the author on a card, names in Chapters |
| title | `font-hand` | 30 | 400 | page titles, empty-state headlines, the wordmark, the signature |
| hero | `font-hand` | 36 | 400 | the onboarding headline only (auth, setup, join) |
| letter body | `font-letter` | 17/1.85 (sm: 18/1.85) | 400 | body, compose textarea |
| letter salutation | `font-letter` | same as body | 400 | so "Dear Jee," and the first line share a voice |
| card snippet | `font-letter` | 15/1.6 | 400 | inbox previews |

The letter body is the only running text set above 16px in the app. The hand
titles are larger in size but they're a few words in a light script, so the
letter still carries the most visual weight on any screen where it appears.
Weights: 400 and 500 only. The 600 goes (L2).

Proposed token: `--text-letter: 17px` with
`--text-letter--line-height: 1.85` in `tokens.css`, which gives a
`text-letter` utility. That replaces the `text-[17px] leading-[1.85]`
duplicated in ComposeLetter and LetterSheet, so the composer and the reader
can't drift apart.

### 3. Spacing and rhythm

Scale: **4, 8, 12, 16, 24, 32, 48, 64, 96.** Most of the codebase is already
on it.

- Page edge: 16 on mobile and 24 from `sm`.
- Paper padding: 24 on mobile and 48 from `sm`, for letters, compose and
  forms alike.
- Inside paper: 8 between a label and its field, 16 between fields, 24 between
  a heading and its first content, 32–40 between sections, with a hairline
  only where the content changes kind.
- Header: 40 above and 24 below, as today. Footer: 64 above and 40 below.
- Lists of paper: 16 between items. Section label to its list: 12. Between
  sections: 48.
- **Columns:** two widths only. **600** is the reading column (the header's
  inner edge, inbox, letters, compose, settings, archive, chapters). **420**
  is for short forms that sit inside the 600 column, centred: auth, setup,
  join and share. This depends on Q5.

### 4. Borders and dividers

`paper-edge` at 1px, always. Use dividers only where the content changes kind:
words → tools in Compose, letter → actions in the modal, section → section in
Settings. Never box something that's already on paper. The one case today is
the DatePicker's bordered `paper-letter` box inside the compose sheet. It keeps
its hairline, because a calendar needs an edge, but it drops the duplicate fill
and goes to the control radius.

### 5. Shadows

- `shadow-letter`: a sheet resting on the desk. Every PaperTexture.
- `shadow-letter-lifted`: a sheet in your hand. A card on hover, the open
  modal panel, the share panel and the toast.
- **Never:** buttons at rest, inputs, chips, icon buttons, pending (held or
  scheduled) items (they're not on the desk yet, see Signature), or anything
  inside the paper.

### 6. Buttons and links

| Kind | Look | Where |
|---|---|---|
| **Primary** | accent fill, label per Q4, 44px tall, 20px side padding, control radius (Q3), 500 weight | one per screen: Send letter, Sign in, Continue, Save, Copy link, Copy invite link, Write the first one |
| **Secondary** | no fill, `paper-edge` hairline, `ink-ui` label, same size | rare: "Keep writing" or "Keep it" when it sits beside a primary |
| **Quiet** | `ink-muted`, 14px, underline offset 4, hover `ink-ui`, 44px hit box | Back, Cancel, Start fresh, Need an account?, Archive and Past chapters links |
| **Destructive** | `ink-ui` text, 500 weight, underlined, 44px hit box, never accent, always behind a confirm that names the consequence | Delete, Cancel letter, End this bond, Discard |
| **Icon** | 44×44 box, 18/1.5 icon, `ink-muted` → `ink-ui` on hover, no background at rest, no scale on hover | the modal's actions, close buttons |

Confirm pattern: *"Delete this letter? It's gone for both of you. This can't
be undone."* followed by **[Delete letter]** (destructive) and **[Keep it]**
(quiet). The verbs are consistent: Delete letter, Cancel letter, End this bond,
Discard letter, and always "Keep it" / "Keep writing" for the way back.

Extraction: buttons repeat across 10+ files and their tap sizes and hierarchy
must be identical, so this clears the "three or more" bar. Proposal: one
`src/components/Button.tsx` with `variant: 'primary' | 'secondary' | 'quiet' |
'destructive' | 'icon'`, which also renders a router `Link` when given `to`.
It's motion-free so PublicLetter and NotFound can use it. Primary's press scale
is CSS `active:scale-[0.98]`, not framer.

### 7. Forms

Label above the field, `font-ui` 14 in `ink-ui` (not muted, because the label
is an instruction). Field: 44px tall, 16px text, `paper-app` fill (the desk
showing through, which is already the case), 1px `paper-edge`, control
radius, focus ring per M10. Helper text 12px muted below. Error: `ink-ui` with
the accent rule (C1), placed directly under the field or button it concerns.
One full-width primary at the bottom of the form, with the mode toggle below it
as a quiet link.

### 8. Icons (Lucide)

18/1.5 standalone, 16/1.5 beside a label, colour inherited from the text role.
An icon may replace a word **only** in the modal's action row (it has
`aria-label`s, and the row is a familiar set of reading-tool verbs) and on
close buttons. **Never** for a destructive action standing alone: in the modal,
Delete keeps the trash icon but sits apart (H4). Never as decoration before a
label (the `📅` case). Scroll-to-top swaps its custom SVG for `ArrowUp`.

### 9. Motion

One curve: `cubic-bezier(0.22, 1, 0.36, 1)`, already used by LetterCard.

| Verb | What moves | Duration |
|---|---|---|
| **Arrival** | a new card and the toast: opacity 0→1, y 12→0 | 400ms |
| **Opening** | card → modal by `layoutId` (keep the current spring, damping ratio 0.9), backdrop fade | as now |
| **Acknowledging** | the fold: opacity 0→1 and a slight scale from the corner, 0.85→1 | 240ms |
| Feedback | colour and shadow on hover, 0.97–0.98 press | 150ms, CSS |

Nothing else moves. Hover scale goes (M4). Share's open gets the curve and an
opacity fade so it matches the letter's.

Token placement conflict to settle: CSS gets `--ease-paper` in `tokens.css`
(a Tailwind v4 `ease-paper` utility). Framer needs the same curve as a JS
array, and it already appears inline in LetterCard. My proposal is a 4-line
`src/design/motion.ts` exporting `EASE_PAPER`, used by every framer call site,
with a comment pointing at the CSS twin. That's a token outside `tokens.css`,
which the brief forbids, so it's open question Q2.

### 10. Responsive

Mobile: the paper runs full width less 16px of desk on each side, with 24px
paper padding. Desktop (`sm`+): a centred 600px column, 48px paper padding.
The header and footer share the column's edges. Modals use the same rule
(`p-4` desk, `p-6`/`sm:p-12` paper). No text below 12px anywhere (the 10px and
11px cases go).

### Signature — the fold vocabulary

**Is the dog-ear working?** Conceptually yes: it's the best idea in the app.
Visually I suspect it's nearly invisible. The flap is `paper-app` on
`paper-letter` (two creams about 3% apart) and the crease is `paper-edge` at
1.14:1. A 28px triangle that close to its background may not read as a fold
at all on a phone. I can't confirm this without seeing it. **Proposal:** give
the flap the shadow a real dog-ear casts: a second, slightly offset triangle
under it in `ink-ui` at ~6% opacity. That's an existing token at low alpha,
so no new hex. It goes through FoldedCorner only.

**Carrying the vocabulary further, without adding anything foreign:**

| State | Today | Proposed, in paper terms |
|---|---|---|
| Loved | dog-ear at bottom-left | unchanged, plus the shadow above |
| **Unread** | 8px accent dot, top right | **Keep the dot.** I considered "still folded" creases across an unread card. They're too subtle to replace an unread marker, and they'd compete with the reading sheet's creases below. Unread is the one place a colour mark is honest |
| **Scheduled** | dashed bordered rectangle, `📅` | the **reverse of the paper**: `paper-app` tone, dashed `paper-edge` edge kept, no shadow (not yet on the desk), and "Arrives 14 November, 9:00" as plain meta |
| **Held** | solid bordered rectangle | the same reverse-of-paper treatment, with a solid edge. Written, waiting, not yet anywhere |
| **Read letter** (modal and public) | flat sheet | two faint horizontal **creases** at ⅓ and ⅔ height, where a letter folds to fit an envelope. The composer spec's decision 6 asked for "a fold crease" and it never shipped. One `paper-edge` hairline and one `paper-app` hairline beneath it per crease, in CSS, behind the words |

Creases go on the reading surface and the public letter only, not on cards or
compose. They're drawn inside LetterSheet's own surface rather than through
`PaperTexture.ornament`, so they never fight the dog-ear for that single slot.
The public letter gets them too, because it's meant to be the most beautiful
page, and it stays motion-free.

---

## Phase 3 — screen by screen

### 1. Inbox `/`
- Cards: snippet `break-words` (H5). Date 12px, no tracking, tabular. Author
  name stays 24px hand. The unread dot stays, at 8px.
- The "Kept" and "Past chapters" links: quiet links with 44px hit boxes, left
  where they are.
- Held and scheduled: reverse-of-paper surfaces (Signature), section labels
  without tracking ("Not sent yet · 2" per Q6, "Scheduled · 1"), `📅` removed
  (J1), the confirm copy fixed (H4), "Send to Jee" as the section's one accent
  action, and Delete destructive.
- Section order unchanged: notice, links, held, scheduled, letters.
- Toast: copy per J1, an arrow on the clickable variant (L4).
- Scroll-to-top: quiet (M9).
- Empty states: the copy stays. "Write the first one" becomes the shared
  primary button.
- Layout: depends on Q5.

### 2. Reading: LetterModal and LetterSheet
- Paper padding per H2. Salutation at body size. Body `text-letter`. Creases
  (Signature). The signature stays 30px hand. The date per J2.
- Close: a 44px icon button with its space reserved (H3), no hover scale.
- Action row: Love, Share and Archive on the right as 44px icon buttons;
  Delete on the left, the same icon size but alone (H4). The confirm replaces
  the row, using the shared pattern.
- The fold's shadow (Signature).

### 3. Compose `/compose`
- Paper padding per H2. The salutation input at body size with a
  `paper-edge` underline.
- The font chips stay chips, as the one deliberate exception to "not
  everything is a pill": they're a set of type specimens, not buttons. Their
  height goes to 44px; they already are about that.
- The word count stays exactly as is.
- Schedule row: a 44px checkbox row (M12), and the DatePicker and time input
  at the control radius, 16px time text. DatePicker cells at least 36px with
  the row's gap making the hit area 44, weekdays per J2.
- Actions: Cancel as a quiet button with a 44px box and Send as primary, with
  a real gap. The Discard confirm uses the shared pattern ("Discard this
  letter? What you've written will be lost." followed by **[Discard letter]**
  **[Keep writing]**). The error moves beside the action row (C1).
- Draft notice: copy per Q6, sitting on the desk above the paper in
  `ink-muted`, and "Start fresh" as a quiet button with a 44px box.

### 4. Kept, Chapters, Chapter
- Naming per Q7.
- Chapters becomes a **table of contents**, not a stack of boxes: each bond is
  a row of a 24px hand name and a 12px muted meta line ("14 letters · March
  2025 – September 2026"), separated by `paper-edge` hairlines on one
  PaperTexture sheet. That's the margin of a book rather than a list of
  records. Hover takes the name to `ink-ui` and moves nothing.
- Chapter: the same cards as Inbox. No unread dot, already the case.
- Empty states: unchanged copy, shared quiet link.

### 5. Sharing: ShareModal, Toast, PublicLetter, NotFound
- ShareModal: a 44px close with space reserved, a 16px select, the URL row
  kept, "Copy link" as primary, a focus trap (L6), the unified backdrop (L7)
  and the shared open curve.
- PublicLetter: inherits every LetterSheet change (creases, date, mobile
  padding). More air above on desktop (`sm:py-24`). The two-line footer
  stays (wordmark plus credit) at 12px, with the emoji per J1. Still no
  framer, no nav, no link chrome.
- NotFound and the unavailable letter: unchanged apart from the shared quiet
  link and 44px hit box.

### 6. Onboarding: Auth, Setup, Join, InviteLink
- Forms per Direction §7. The 16px inputs fix C3.
- The auth headline stays "Dear Jee" in hero hand. The subline is "Letters,
  for the two of you." in both modes (L3). The mode toggle is a quiet link
  with a 44px box.
- Setup: "What should they call you?" as the hero.
- Join: the states stay, and "Write a letter" is the shared primary.
- InviteLink: the URL row is kept and "Copy invite link" is primary.

### 7. Settings "You"
- Title at the title size (M11). Sections divided by hairlines: **Your name**
  (field + Save primary + "Saved"), **Your bond** (status in the letter face,
  "End this bond" as a destructive link → confirm with the existing
  consequence copy → **[End this bond]** destructive, **[Keep it]** quiet), and
  **Sign out** (quiet) in its own section at the bottom.
- Section labels at 14px `ink-ui`, no tracking.
- Delete account and the invite link: see Q8. **This plan does not add them.**

### 8. Shell: Layout
- Header and footer aligned to the 600 column (Q5). The wordmark stays 30px
  hand, with `ink-ui` → `accent` on hover as today (it's the brand mark).
- Nav: "Write a letter" and "You" with 44px hit boxes, `aria-current` and
  `ink-ui` for the current page (L5), and both at weight 400 (today one is 500
  and one is 400).
- Footer per J1.

### Conflicts with out-of-scope work
- **Dark mode:** everything above assigns tokens by role, so a dark theme
  remaps tokens and doesn't touch components. The one risk is the fold's
  shadow at `ink-ui`/6%, which would need its own dark value.
- **PWA:** none.
- **Phase-10 themes:** the theme ornaments use top-left and bottom-right
  corners and a ~10px inset border (Keepsake). The creases are full-width
  hairlines at ⅓ and ⅔, so they'd cross a Keepsake border's sides. Harmless,
  arguably right (a real bordered letter creases too), but worth knowing.
  `accent-gold` stays reserved for "Sealed".

---

## Open questions — I need your answer on these before Phase 4

| # | Question | My recommendation |
|---|---|---|
| J1 | Emoji: `💌` toasts, `❤️` footer, `📅` scheduled | drop 📅, drop 💌 and "!", keep ❤️ as your signature |
| J2 | Postmark pill and weekday labels | plain muted date (A); two-letter sentence-case weekdays |
| J3 | Hover "glow" on buttons | small resting shadow on hover and a press scale; cards keep the lifted shadow |
| Q2 | `src/design/motion.ts` for framer's ease (a token outside `tokens.css`) | yes, with a comment linking it to `--ease-paper` |
| Q3 | Button radius: keep pills, or go to the control radius (10px)? | 10px for buttons and fields, pills only for the font chips, dots and the toast |
| Q4 | Primary label contrast is 3.19:1. Options: keep it (record it like `ink-muted`) · `ink-ui` label at 4.43 · `ink-ui` fill with a cream label (14:1, and accent then marks only selection and unread) | your call. I'd keep the cream label and record it, because the other two change the app's colour identity |
| Q5 | Inbox width: keep the 768 two-column grid, or one 600 column of stacked letters to match every other screen? | 600 single column. **Overruled after seeing it built: the two-up grid stays, in the 768 shell** |
| Q6 | "Unsent" collision: rename the held section, the draft notice, or both? | held → "Not sent yet"; draft → "Picked up where you left off, {date}" |
| Q7 | "Archive" or "Kept"? | "Kept" everywhere in visible copy; the route stays `/archive` |
| Q8 | Settings has no delete-account control and no invite link, though the brief assumes both. Out of scope as a UI pass? | out of scope: they're features, not polish. Note them for the backlog |
| — | The crease idea and the dog-ear shadow | both, but each needs your eyes in a browser before it ships, since I can't see them |

## What Phase 4 will and won't touch

**Will:** `src/components/*`, `src/routes/*`, `src/design/*` (tokens.css
additions: `--text-letter`, `--ease-paper`, possibly `--radius-control`; the
FoldedCorner shadow; fonts.ts trims), and one new `Button.tsx`.

**Won't:** `src/data/`, `supabase/`, `src/hooks/`, `src/lib/validation.ts`
or `BODY_FONTS`, the five letter fonts, `App.tsx`'s MotionConfig, or the
PublicLetter/NotFound motion-free rule. No dependencies, no component tests.

Pass order follows the brief: layout and spacing → colour and surfaces →
typography → icons → component consistency (Button) → interaction states →
responsive → motion → polish. One task per pass, with a review after each.
