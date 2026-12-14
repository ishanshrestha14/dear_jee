/**
 * The app's one easing curve, as Framer Motion wants it. Mirrors
 * `--ease-paper` in tokens.css — the only design value that lives outside
 * that file, because Framer cannot read a CSS custom property as an easing.
 * Change both together.
 */
export const EASE_PAPER = [0.22, 1, 0.36, 1] as const
