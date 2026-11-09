import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Archive, ArchiveRestore, Heart, Share2, Trash2, X } from 'lucide-react'
import { PaperTexture } from '../design/PaperTexture'
import { FoldedCorner } from '../design/FoldedCorner'
import { Creases } from '../design/Creases'
import { EASE_PAPER } from '../design/motion'
import { LetterSheet } from './LetterSheet'
import { Button } from './Button'
import { iconButtonLayout } from './styles'
import type { Letter } from '../data/types'

interface LetterModalProps {
  letter: Letter
  authorName: string
  recipientName: string
  archived: boolean
  /**
   * A letter in a past chapter. Hides the archive toggle, because with
   * listConversation scoped to the open bond an un-archived past letter would
   * appear in NEITHER home nor archive — it would simply vanish. Share and
   * Delete stay: both concern your own copy.
   */
  readOnly?: boolean
  /** Whether this letter's corner is currently turned down. */
  folded: boolean
  /**
   * Folds or unfolds. Absent means no control — the writer, the archive and a
   * past chapter all see the fold but cannot change it.
   */
  onFold?: () => void
  trapActive: boolean
  onClose: () => void
  onArchive: () => void
  onDelete: () => void
  onShare: () => void
}

/**
 * The reading view. The panel carries the same layoutId as its card, so
 * Framer Motion grows it out of the card's position — the movement that
 * reads as a letter unfolding rather than a dialog appearing.
 */
const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'

export function LetterModal({
  letter,
  authorName,
  recipientName,
  archived,
  readOnly = false,
  folded,
  onFold,
  trapActive,
  onClose,
  onArchive,
  onDelete,
  onShare,
}: LetterModalProps) {
  const panelRef = useRef<HTMLDivElement>(null)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  // A ref, not a dependency: the keydown listener is set up once per
  // mount (see the effect below), and reading trapActive through a ref lets
  // that same closure see the current value on every keystroke without
  // re-running the effect — and without a stale value from the render the
  // listener was created in.
  const trapActiveRef = useRef(trapActive)
  useEffect(() => {
    trapActiveRef.current = trapActive
  }, [trapActive])

  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null
    panelRef.current?.focus()

    const onKey = (event: KeyboardEvent) => {
      // Guard first, above Escape too: ShareModal registers its own window
      // keydown listener, so a single Escape reaches both. While the share
      // panel is open the letter must ignore Escape entirely and let
      // ShareModal handle it — otherwise the letter closes underneath it.
      if (!trapActiveRef.current) return
      if (event.key === 'Escape') {
        onClose()
        return
      }
      if (event.key !== 'Tab') return

      const panel = panelRef.current
      if (!panel) return
      const focusable = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR))
      if (focusable.length === 0) return

      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      const active = document.activeElement

      if (event.shiftKey) {
        if (active === first || !panel.contains(active)) {
          event.preventDefault()
          last.focus()
        }
      } else {
        if (active === last || !panel.contains(active)) {
          event.preventDefault()
          first.focus()
        }
      }
    }
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
      previouslyFocused?.focus()
    }
  }, [onClose])

  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto overscroll-contain p-4 py-10 sm:py-16"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Letter from ${authorName}`}
      // A long letter scrolls THIS container, not the page. layoutScroll tells
      // Framer it scrolls, so the layoutId panel is measured against the
      // scrolled position rather than snapping back to the top on re-render.
      // overscroll-contain stops iOS chaining the scroll to the page behind.
      layoutScroll
    >
      {/*
        will-change keeps this on its own compositing layer for as long as
        the modal is mounted — otherwise Chrome drops the backdrop-filter
        once the panel's layoutId transform animation settles, so the blur
        is visible mid-open and then vanishes. Deliberately NOT a `transform`
        hack: combining `transform` with `backdrop-filter` on the same
        element is a known Safari bug that kills the filter outright.
      */}
      <div
        className="fixed inset-0 bg-ink-ui/25 backdrop-blur-sm"
        style={{ willChange: 'backdrop-filter' }}
        aria-hidden
      />

      <motion.div
        ref={panelRef}
        tabIndex={-1}
        layoutId={`letter-${letter.id}`}
        onClick={(event) => event.stopPropagation()}
        transition={{ type: 'spring', stiffness: 210, damping: 26 }}
        className="relative w-full max-w-[600px] rounded-letter shadow-letter-lifted focus:outline-none"
      >
        <PaperTexture
          className="p-6 sm:p-12"
          ornament={
            <>
              <Creases />
              {/*
                The acknowledging motion: the corner turns down from its own
                point. initial={false} so a letter that was already folded
                opens folded rather than re-playing the gesture every time.
              */}
              <AnimatePresence initial={false}>
                {folded && (
                  <motion.div
                    key="fold"
                    className="pointer-events-none absolute bottom-0 left-0 h-7 w-7"
                    style={{ transformOrigin: 'bottom left' }}
                    initial={{ opacity: 0, scale: 0.85 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.85 }}
                    transition={{ duration: 0.24, ease: EASE_PAPER }}
                  >
                    <FoldedCorner />
                  </motion.div>
                )}
              </AnimatePresence>
            </>
          }
        >
          {/*
            Close lives as an overlay above LetterSheet (not inside it —
            LetterSheet is the letter's own content, shared with the public
            page, which has no close button). Its 44px box is centred on the
            salutation's line and its glyph aligned to the text's right edge;
            LetterSheet's reserveTopRight keeps a long salutation from
            running underneath it.
          */}
          <Button
            variant="icon"
            onClick={onClose}
            aria-label="Close letter"
            className="absolute -right-3 -top-1.5 z-10 sm:right-3"
          >
            <X size={18} strokeWidth={1.5} />
          </Button>

          <LetterSheet
            salutation={letter.salutation}
            body={letter.message}
            bodyFont={letter.bodyFont}
            authorName={authorName}
            recipientName={recipientName}
            createdAt={letter.createdAt}
            reserveTopRight
          />

          <div className="mt-10 border-t border-paper-edge pt-4">
            {confirmingDelete ? (
              <div className="flex flex-wrap items-center justify-end gap-x-6 gap-y-1">
                <p className="mr-auto font-ui text-sm text-ink-ui">
                  Delete your copy of this letter? This can't be undone.
                </p>
                <Button variant="destructive" onClick={onDelete}>
                  Delete letter
                </Button>
                <Button variant="quiet" onClick={() => setConfirmingDelete(false)}>
                  Keep it
                </Button>
              </div>
            ) : (
              /*
                Delete sits alone at the far end from the reading verbs, so the
                irreversible one is never the neighbour of a routine one.
              */
              <div className="-mx-3 flex items-center justify-between">
                <Button
                  variant="icon"
                  onClick={() => setConfirmingDelete(true)}
                  aria-label="Delete this letter"
                >
                  <Trash2 size={18} strokeWidth={1.5} />
                </Button>

                <div className="flex items-center gap-1">
                  {onFold !== undefined && (
                    <button
                      type="button"
                      onClick={onFold}
                      aria-pressed={folded}
                      aria-label="Love this letter"
                      className={`${iconButtonLayout} ${
                        folded ? 'text-accent' : 'text-ink-muted hover:text-ink-ui'
                      }`}
                    >
                      {/*
                        The heart is the verb; the turned-down corner it leaves on
                        the page is the trace. Filled when loved, outline when not
                        — the state has to survive without colour, since text-accent
                        alone would not reach a low-vision reader, and aria-pressed
                        carries it for a screen reader.

                        No animation on the fill: a heart that pops is the chat-app
                        instinct this app keeps declining. The press is the CSS
                        active scale every icon button shares.
                      */}
                      <Heart size={18} strokeWidth={1.5} fill={folded ? 'currentColor' : 'none'} />
                    </button>
                  )}
                  <Button variant="icon" onClick={onShare} aria-label="Share this letter">
                    <Share2 size={18} strokeWidth={1.5} />
                  </Button>
                  {!readOnly && (
                    <Button
                      variant="icon"
                      onClick={onArchive}
                      aria-label={archived ? 'Move back to your letters' : 'Move to Kept'}
                    >
                      {archived ? (
                        <ArchiveRestore size={18} strokeWidth={1.5} />
                      ) : (
                        <Archive size={18} strokeWidth={1.5} />
                      )}
                    </Button>
                  )}
                </div>
              </div>
            )}
          </div>
        </PaperTexture>
      </motion.div>
    </motion.div>
  )
}
