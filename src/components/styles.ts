/**
 * Shared class strings for controls. Kept in a .ts file rather than beside
 * Button so the heart toggle and the date cells — which need their own colour
 * logic — can reuse the layout without fighting Button's colour classes.
 *
 * Every control's hit box is at least 44px (min-h-11 / h-11 w-11); the type
 * stays small and the extra height is padding, not visible size.
 */

const BASE =
  'inline-flex min-h-11 items-center justify-center gap-2 font-ui text-sm ' +
  'transition-[color,background-color,border-color,box-shadow,transform] duration-150 ease-paper ' +
  'disabled:cursor-not-allowed disabled:opacity-40'

export const buttonStyles = {
  /** One per screen: the thing to tap. Hover lifts a millimetre off the desk. */
  primary: `${BASE} rounded-control bg-accent px-5 font-medium text-paper-app hover:shadow-letter active:scale-[0.98] disabled:hover:shadow-none disabled:active:scale-100`,
  /** Beside a primary, when the way back needs more than a quiet link. */
  secondary: `${BASE} rounded-control border border-paper-edge px-5 text-ink-ui hover:border-ink-muted`,
  /** Back, Cancel, Start fresh: present, never loud. */
  quiet: `${BASE} -mx-2 px-2 text-ink-muted underline underline-offset-4 hover:text-ink-ui`,
  /** Irreversible. Never accent — full ink, set apart, behind a confirm. */
  destructive: `${BASE} -mx-2 px-2 font-medium text-ink-ui underline underline-offset-4 hover:decoration-2`,
  /** A 44px box around an 18px glyph. Colour on hover, no growth. */
  icon: `${BASE} h-11 w-11 shrink-0 rounded-full text-ink-muted hover:bg-paper-edge/40 hover:text-ink-ui active:scale-[0.97]`,
} as const

/** The icon button's layout without its colour, for toggles that set their own. */
export const iconButtonLayout =
  `${BASE} h-11 w-11 shrink-0 rounded-full hover:bg-paper-edge/40 active:scale-[0.97]`

/**
 * Text fields and selects. 16px text is load-bearing: iOS Safari zooms the
 * page on focus for anything smaller.
 */
export const fieldStyles =
  'block min-h-11 w-full rounded-control border border-paper-edge bg-paper-app px-3 ' +
  'font-ui text-base text-ink-ui transition-colors duration-150 ease-paper ' +
  'focus:border-ink-ui focus:outline-none'

/** A label is an instruction, so it is read-weight ink, not muted. */
export const labelStyles = 'block font-ui text-sm text-ink-ui'
