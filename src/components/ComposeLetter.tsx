import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Send } from 'lucide-react'
import { PaperTexture } from '../design/PaperTexture'
import { fontStack, loadLetterFont } from '../design/letterFonts'
import { DatePicker } from './DatePicker'
import { Button } from './Button'
import { ErrorNote } from './ErrorNote'
import {
  kathmanduDateTimeToUtcIso,
  todayInKathmandu,
  utcIsoToKathmanduParts,
} from '../lib/format'
import {
  BODY_FONTS,
  MAX_LETTER_LENGTH,
  MAX_SALUTATION_LENGTH,
  validateLetter,
  validateScheduledFor,
} from '../lib/validation'
import type { BodyFont } from '../lib/validation'

interface ComposeLetterProps {
  partnerName: string
  onSend: (
    message: string,
    salutation: string | null,
    bodyFont: BodyFont | null,
    scheduledFor: string | null,
  ) => Promise<{ ok: boolean; error?: string }>
  onCancel: () => void
  disabled?: boolean
  /** Pre-fills the page for editing an existing pending letter. */
  initialMessage?: string
  initialSalutation?: string
  initialBodyFont?: BodyFont | null
  initialScheduledFor?: string | null
  /** Swaps the button's resting and in-flight copy for the edit case. */
  submitLabel?: string
  sendingLabel?: string
  /**
   * Fired whenever the words, the salutation or the face change. Only the
   * fresh-letter caller passes it; editing a scheduled letter does not
   * autosave, because that letter already has a saved copy on the server.
   */
  onDraftChange?: (draft: {
    message: string
    salutation: string
    bodyFont: BodyFont | null
  }) => void
}

/** A blank page. Nothing on screen competes with the writing. */
export function ComposeLetter({
  partnerName,
  onSend,
  onCancel,
  disabled = false,
  initialMessage = '',
  initialSalutation = '',
  initialBodyFont = null,
  initialScheduledFor = null,
  submitLabel = 'Send letter',
  sendingLabel = 'Sending…',
  onDraftChange,
}: ComposeLetterProps) {
  const [message, setMessage] = useState(initialMessage)
  const [salutation, setSalutation] = useState(initialSalutation)
  const [bodyFont, setBodyFont] = useState<BodyFont | null>(initialBodyFont)
  const [error, setError] = useState<string | null>(null)
  const [sending, setSending] = useState(false)
  const [confirmingCancel, setConfirmingCancel] = useState(false)
  // Pre-checked when editing an already-scheduled letter; off by default for
  // a fresh letter, which is exactly today's "send now" behaviour. The date
  // and time are kept as separate Kathmandu wall-clock values — that's what
  // the picker and the time input each edit — and combined into a UTC
  // instant only at send time.
  const initialParts = initialScheduledFor === null ? null : utcIsoToKathmanduParts(initialScheduledFor)
  const [scheduling, setScheduling] = useState(initialScheduledFor !== null)
  const [scheduledDate, setScheduledDate] = useState<string | null>(initialParts?.date ?? null)
  const [scheduledTime, setScheduledTime] = useState(initialParts?.time ?? '09:00')
  const todayKtm = todayInKathmandu()

  // Reports every change upward for autosave. An effect rather than a call
  // inside each setState so that all three fields are covered by one path,
  // including the clearing that happens after a successful send.
  useEffect(() => {
    if (onDraftChange === undefined) return
    onDraftChange({ message, salutation, bodyFont })
  }, [message, salutation, bodyFont, onDraftChange])

  // The page grows with the letter instead of the letter scrolling inside a
  // twelve-row box: a long letter scrolls the whole page, the way a long
  // sheet of paper would. rows={12} still sets the starting height, because
  // resetting to 'auto' first lets the box shrink back as well as grow. The
  // face is a dependency because a different font wraps to a different height.
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  useLayoutEffect(() => {
    const fit = () => {
      const el = textareaRef.current
      if (el === null) return
      el.style.height = 'auto'
      el.style.height = `${el.scrollHeight}px`
    }
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [message, bodyFont])

  const words = message.trim() === '' ? 0 : message.trim().split(/\s+/).length
  const valid = validateLetter(message).ok
  const dirty = message.trim().length > 0

  async function handleSend() {
    const validation = validateLetter(message)
    if (!validation.ok) {
      setError(validation.reason)
      return
    }
    if (scheduling && scheduledDate === null) {
      setError('Choose a date for this letter to arrive.')
      return
    }
    const chosenDate =
      scheduling && scheduledDate !== null
        ? kathmanduDateTimeToUtcIso(scheduledDate, scheduledTime)
        : null
    const dateCheck = validateScheduledFor(chosenDate)
    if (!dateCheck.ok) {
      setError(dateCheck.reason)
      return
    }
    setSending(true)
    const result = await onSend(
      message,
      salutation.trim() === '' ? null : salutation.trim(),
      bodyFont,
      chosenDate,
    )
    setSending(false)
    if (result.ok) {
      setMessage('')
      setSalutation('')
    } else setError(result.error ?? 'The letter could not be sent.')
  }

  // Nothing written: leave silently. Something written: ask. Losing ten
  // minutes of writing to someone you miss is the worst failure this screen
  // has, and it is worth one extra tap to prevent.
  function handleCancel() {
    if (!dirty) {
      onCancel()
      return
    }
    setConfirmingCancel(true)
  }

  return (
    <div className="mx-auto max-w-[600px]">
      <PaperTexture className="p-6 sm:p-12">
        <p className="font-letter text-letter text-ink-letter">
          Dear{' '}
          <input
            type="text"
            value={salutation}
            onChange={(event) => setSalutation(event.target.value)}
            maxLength={MAX_SALUTATION_LENGTH}
            placeholder={partnerName || 'you'}
            aria-label="How to address them"
            className="max-w-full border-b border-paper-edge bg-transparent font-letter text-letter text-ink-letter transition-colors duration-150 ease-paper placeholder:text-ink-muted/60 focus:border-ink-ui focus:outline-none"
            size={Math.max((salutation || partnerName || 'you').length, 4)}
          />
          ,
        </p>

        <textarea
          ref={textareaRef}
          value={message}
          onChange={(event) => {
            setMessage(event.target.value)
            if (error) setError(null)
          }}
          rows={12}
          autoFocus
          disabled={disabled}
          aria-label="Your letter"
          aria-describedby="compose-word-count"
          placeholder="Tell them what you were thinking about this morning…"
          style={{ fontFamily: fontStack(bodyFont) }}
          className="mt-5 w-full resize-none overflow-hidden bg-transparent text-letter text-ink-letter placeholder:text-ink-muted/60 focus:outline-none disabled:opacity-60"
        />

        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-paper-edge pt-4">
          <span id="compose-word-count" className="font-ui text-xs tabular-nums text-ink-muted">
            {words} {words === 1 ? 'word' : 'words'}
            {message.length > 4500 && ` · ${MAX_LETTER_LENGTH - message.length} characters left`}
          </span>

          {/*
            The one place pills stay: these are type specimens, each set in its
            own face, not buttons — the chip is the swatch. -mx-3 cancels the
            chips' own padding so the first face's text lines up with the
            letter's left edge when the row wraps on a phone.
          */}
          <div className="-mx-3 flex flex-wrap items-center gap-1">
            {BODY_FONTS.map((font) => (
              <button
                key={font.id}
                type="button"
                onClick={() => {
                  setBodyFont(font.id)
                  void loadLetterFont(font.id)
                }}
                aria-pressed={bodyFont === font.id}
                style={{ fontFamily: font.stack }}
                className={`min-h-11 rounded-full px-3 text-sm transition-colors duration-150 ease-paper ${
                  bodyFont === font.id
                    ? 'bg-accent-soft text-ink-ui'
                    : 'text-ink-muted hover:text-ink-ui'
                }`}
              >
                {font.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 border-t border-paper-edge pt-2">
          <label className="flex min-h-11 cursor-pointer items-center gap-3 font-ui text-sm text-ink-ui">
            <input
              type="checkbox"
              checked={scheduling}
              onChange={(event) => {
                setScheduling(event.target.checked)
                if (!event.target.checked) setScheduledDate(null)
              }}
              className="h-4 w-4 accent-accent"
            />
            Schedule for later
          </label>
          {scheduling && (
            <div className="mt-2 flex flex-wrap items-start gap-4">
              <DatePicker value={scheduledDate} min={todayKtm} onChange={setScheduledDate} />
              <div className="flex items-center gap-3">
                <input
                  type="time"
                  value={scheduledTime}
                  onChange={(event) => setScheduledTime(event.target.value)}
                  aria-label="Deliver at"
                  className="min-h-11 rounded-control border border-paper-edge bg-transparent px-3 font-ui text-base tabular-nums text-ink-ui transition-colors duration-150 ease-paper focus:border-ink-ui focus:outline-none"
                />
                <span className="font-ui text-xs text-ink-muted">Nepal time</span>
              </div>
            </div>
          )}
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-end gap-x-6 gap-y-2">
          {confirmingCancel ? (
            <>
              <p className="mr-auto font-ui text-sm text-ink-ui">
                Discard this letter? What you've written will be lost.
              </p>
              <Button variant="destructive" onClick={onCancel}>
                Discard letter
              </Button>
              <Button variant="quiet" onClick={() => setConfirmingCancel(false)}>
                Keep writing
              </Button>
            </>
          ) : (
            <>
              <Button variant="quiet" onClick={handleCancel}>
                Cancel
              </Button>
              <Button
                variant="primary"
                onClick={() => void handleSend()}
                disabled={!valid || sending || disabled}
              >
                <Send size={16} strokeWidth={1.5} />
                {sending ? sendingLabel : submitLabel}
              </Button>
            </>
          )}
        </div>

        {error && <ErrorNote className="mt-4">{error}</ErrorNote>}
      </PaperTexture>
    </div>
  )
}
