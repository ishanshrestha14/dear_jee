import { useEffect } from 'react'
import { formatLetterTimestamp } from '../lib/format'
import { fontStack, loadLetterFont } from '../design/letterFonts'
import type { BodyFont } from '../lib/validation'

interface LetterSheetProps {
  /** Null renders the recipient's name, which is how older letters read. */
  salutation: string | null
  body: string
  bodyFont: BodyFont | null
  authorName: string
  recipientName: string
  createdAt: string
  /**
   * Keeps the salutation clear of an overlay in the top-right corner — the
   * modal's close button. A 60-character salutation would otherwise run
   * underneath it on a phone. The public page has no overlay and leaves it off.
   */
  reserveTopRight?: boolean
}

/**
 * The letter itself — the paper, not the chrome around it.
 *
 * Shared by LetterModal and PublicLetter because they render the same object
 * and had already drifted apart once. A redesign applied to only one of them
 * would leave a stranger reading a plainer letter than the recipient does,
 * which is backwards: the public page is the one someone chooses to show
 * people.
 */
export function LetterSheet({
  salutation,
  body,
  bodyFont,
  authorName,
  recipientName,
  createdAt,
  reserveTopRight = false,
}: LetterSheetProps) {
  useEffect(() => {
    void loadLetterFont(bodyFont)
  }, [bodyFont])

  return (
    <div className="sm:px-6">
      <p
        className={`wrap-anywhere text-letter text-ink-letter ${reserveTopRight ? 'pr-10' : ''}`}
        style={{ fontFamily: fontStack(bodyFont) }}
      >
        Dear {salutation ?? recipientName},
      </p>

      {/*
        wrap-anywhere is load-bearing, not cosmetic: whitespace-pre-wrap breaks
        at word boundaries only, so a pasted URL — one unbroken token longer
        than the column — would push the sheet past a 375px viewport. Named in
        the 2026-09-10 responsive audit as the most likely way a real letter
        breaks the page. It must be `anywhere`, not break-words: only
        `anywhere` lowers the element's min-content width, and inside a grid
        or flex track that is what decides whether the track can shrink.
      */}
      <p
        className="mt-5 whitespace-pre-wrap wrap-anywhere text-letter text-ink-letter"
        style={{ fontFamily: fontStack(bodyFont) }}
      >
        {body}
      </p>

      <div className="mt-8 text-right">
        <p className="wrap-anywhere font-hand text-3xl text-ink-ui">With love, {authorName}</p>
        {/*
          Small, muted, sentence case — what the PRD asked for. This was an
          uppercase tracked pill styled as a postmark; it read as a status
          badge on the one surface that should carry no chrome at all.
        */}
        <p className="mt-3 font-ui text-xs tabular-nums text-ink-muted">
          {formatLetterTimestamp(createdAt)}
        </p>
      </div>
    </div>
  )
}
