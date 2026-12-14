# Christmas snowfall — short design

**Intent.** A small seasonal snowfall over the signed-in app that feels warm
and cosy — a card on the mantelpiece, not a blizzard.

**Approaches (flake colour).** Gold + blush (`--color-accent-gold`,
`--color-accent-soft`) with a soft glow; paper-edge beige with a warm shadow;
a beige/gold mix. Gold + blush was built first; the owner then switched to
**glacier blue** (`--color-snow`, `#8FB8CC`) as more natural — a palette
exception reserved for the snowfall, recorded in CLAUDE.md.
White was never an option: it disappears on `#FDFBF7` and the palette forbids it.

**Design.**
- `src/design/Snowfall.tsx` — 28 six-armed SVG snowflakes, 10–22px, slowly
  spinning, glacier blue with a soft drop-shadow glow. Deterministic positions (seeded RNG),
  14–26s fall with a gentle x sway.
- Topmost layer: fixed, `z-[70]` (above the scroll button's 61, toast's 60,
  modals' 50–55), `pointer-events-none`, `aria-hidden`. Flakes do cross letter
  text, so opacity stays at 0.5–0.85.
- Date-gated by `isSnowSeason` in `src/lib/season.ts`: December only, local
  time. Logic test in `season.test.ts`.
- Signed-in chrome only. The public letter and unsubscribe pages stay plain.

**Reduced motion.** No per-component guard. Only positional properties (x, y, rotate)
animate; under `<MotionConfig reducedMotion="user">` framer-motion 13 swaps a
positional transition for `{ type: false }` (repeat dropped), so each flake
jumps to its final keyframe below the viewport and no snow shows.

**Non-goals.** No user toggle, no snow on shared letters, no accumulation.
