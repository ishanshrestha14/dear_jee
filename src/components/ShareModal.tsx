import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { Check, Link as LinkIcon, X } from 'lucide-react'
import { PaperTexture } from '../design/PaperTexture'
import { EASE_PAPER } from '../design/motion'
import { Button } from './Button'
import { fieldStyles, labelStyles } from './styles'
import type { Letter } from '../data/types'

interface ShareModalProps {
  letter: Letter
  onClose: () => void
  onSetShared: (shared: boolean) => void
  onCopied: () => void
}

/**
 * The access panel, modelled on Drive's "General access" section — the only
 * part of that dialog that means anything in a two-person app. There are no
 * roles to grant and nobody to invite; there is only "can a stranger with the
 * link read this".
 */
const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'

export function ShareModal({ letter, onClose, onSetShared, onCopied }: ShareModalProps) {
  const panelRef = useRef<HTMLDivElement>(null)
  const [copied, setCopied] = useState(false)
  const url = letter.shareSlug === null ? '' : `${window.location.origin}/letter/${letter.shareSlug}`

  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null
    panelRef.current?.focus()

    // Escape closes; Tab stays inside the panel. Without the trap, Tab walked
    // out of the share panel into the letter modal underneath it. Same
    // approach as LetterModal's.
    const onKey = (event: KeyboardEvent) => {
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
      } else if (active === last || !panel.contains(active)) {
        event.preventDefault()
        first.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      previouslyFocused?.focus()
    }
  }, [onClose])

  async function copy() {
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Dear Jee', url })
        return
      }
      await navigator.clipboard.writeText(url)
      setCopied(true)
      onCopied()
      window.setTimeout(() => setCopied(false), 1200)
    } catch {
      // The share sheet was dismissed, or the clipboard was refused. The URL
      // is on screen to copy by hand; nothing to recover from.
    }
  }

  return (
    <motion.div
      className="fixed inset-0 z-[55] flex items-center justify-center p-4"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Share this letter"
    >
      <div className="fixed inset-0 bg-ink-ui/30 backdrop-blur-sm" aria-hidden />

      <motion.div
        ref={panelRef}
        tabIndex={-1}
        onClick={(event) => event.stopPropagation()}
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.98 }}
        transition={{ duration: 0.24, ease: EASE_PAPER }}
        className="relative w-full max-w-[420px] rounded-letter shadow-letter-lifted focus:outline-none"
      >
        <PaperTexture className="p-6 sm:p-8">
          <Button
            variant="icon"
            onClick={onClose}
            aria-label="Close sharing"
            className="absolute -right-3 -top-2"
          >
            <X size={18} strokeWidth={1.5} />
          </Button>

          <h2 className="pr-10 font-hand text-3xl text-ink-ui">Share this letter</h2>
          <p className="mt-2 font-ui text-sm text-ink-muted">
            {letter.isPublic
              ? 'Anyone with the link can read this.'
              : 'Only the two of you can read this.'}
          </p>

          <label htmlFor="access" className={`mt-6 ${labelStyles}`}>
            Who can read it
          </label>
          <select
            id="access"
            value={letter.isPublic ? 'public' : 'private'}
            onChange={(event) => onSetShared(event.target.value === 'public')}
            className={`mt-2 ${fieldStyles}`}
          >
            <option value="private">Only you two</option>
            <option value="public">Anyone with the link</option>
          </select>

          {letter.isPublic && letter.shareSlug !== null && (
            <>
              <p className="mt-6 break-all rounded-control border border-paper-edge bg-paper-app px-3 py-3 font-ui text-xs text-ink-muted">
                {url}
              </p>
              <Button variant="primary" onClick={() => void copy()} className="mt-4">
                {copied ? <Check size={16} strokeWidth={1.5} /> : <LinkIcon size={16} strokeWidth={1.5} />}
                {copied ? 'Copied' : 'Copy link'}
              </Button>
            </>
          )}
        </PaperTexture>
      </motion.div>
    </motion.div>
  )
}
