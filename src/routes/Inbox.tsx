import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence } from 'framer-motion'
import { Link } from 'react-router-dom'
import { LetterCard } from '../components/LetterCard'
import { LetterModal } from '../components/LetterModal'
import { ShareModal } from '../components/ShareModal'
import { Toast } from '../components/Toast'
import { ScrollToTopButton, scrollToTop } from '../components/ScrollToTopButton'
import { useLettersContext } from '../hooks/LettersProvider'
import { useBonds } from '../hooks/useBonds'
import { useAuth } from '../auth/useAuth'
import { InviteLink } from '../components/InviteLink'
import { Button } from '../components/Button'
import { ErrorNote } from '../components/ErrorNote'
import { cancelledByBondEnding, formatLetterDate, formatLetterTimestamp, snippet } from '../lib/format'
import type { Letter } from '../data/types'

export default function Inbox() {
  const {
    letters,
    archived,
    held,
    scheduled,
    hasBond,
    partnerName,
    loading,
    error,
    hasMoreLetters,
    loadingMore,
    loadMoreLetters,
    newArrivals,
    clearNewArrivals,
    markRead,
    setArchived,
    deleteForMe,
    setShared,
    sendHeld,
    setAcknowledged,
  } = useLettersContext()
  const { userId, profile } = useAuth()
  const { past, acknowledgeEnd } = useBonds()
  // Only a bond whose ending this person has not yet seen. seenEndAt is
  // resolved per caller by the repository, so this never fires for the other
  // side's acknowledgement.
  const unseenEnd = past.find((b) => b.seenEndAt === null) ?? null
  const [openId, setOpenId] = useState<string | null>(null)
  const [sharingId, setSharingId] = useState<string | null>(null)
  const [toast, setToast] = useState<{
    message: string
    onClick?: () => void
    durationMs?: number
  } | null>(null)
  // A held letter has no chapter and no confirmed recipient yet, so it gets
  // its own lightweight expand/delete rather than the full LetterModal
  // (which assumes a chapter to archive into and a receiver to share with).
  const [expandedHeldId, setExpandedHeldId] = useState<string | null>(null)
  const [confirmingHeldDeleteId, setConfirmingHeldDeleteId] = useState<string | null>(null)
  const [confirmingScheduledCancelId, setConfirmingScheduledCancelId] = useState<string | null>(null)

  // Derived, not captured — the same reason `sharing` is derived. Polling
  // replaces this list while a letter is open, and a captured Letter object
  // would leave the modal rendering a snapshot that no longer matches the
  // store.
  const open = openId === null ? null : (letters.find((l) => l.id === openId) ?? null)

  // Derived, not a snapshot. Toggling sharing reloads the list, and the modal
  // must re-render with the new isPublic and the newly minted slug — a
  // captured Letter object would still say "Only you two" and show no link,
  // seconds after the user turned sharing on.
  const sharing = sharingId === null ? null : (letters.find((l) => l.id === sharingId) ?? null)

  // A callback ref, not useRef + useEffect. The sentinel only exists in the
  // main return branch, so while `loading` is true there is no node to
  // observe. With an effect keyed on [hasMoreLetters, loadMoreLetters], the
  // render that flips hasMoreLetters false -> true is not guaranteed to be
  // the same render that flips loading true -> false; if it isn't, the effect
  // runs once against a null node, never re-runs, and infinite scroll
  // silently does nothing for the rest of the session. It happens to work
  // today only because React batches those two setStates into one render.
  // A callback ref fires when the node actually mounts, so attachment cannot
  // depend on that scheduling detail.
  const observerRef = useRef<IntersectionObserver | null>(null)
  const loadMoreRef = useRef(loadMoreLetters)
  // Written in an effect, never during render. loadMoreLetters guards on
  // hasMoreLetters internally, so a ref that is one render stale cannot
  // over-fetch — it just returns early.
  useEffect(() => {
    loadMoreRef.current = loadMoreLetters
  }, [loadMoreLetters])

  const sentinelRef = useCallback((node: HTMLDivElement | null) => {
    observerRef.current?.disconnect()
    if (node === null) return
    // rootMargin fires the fetch a little before the sentinel is actually on
    // screen, so the next page is usually ready before the reader reaches
    // the bottom rather than after.
    observerRef.current = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) void loadMoreRef.current()
      },
      { rootMargin: '400px' },
    )
    observerRef.current.observe(node)
  }, [])

  useEffect(() => () => observerRef.current?.disconnect(), [])

  const closeLetter = useCallback(() => setOpenId(null), [])
  const closeShare = useCallback(() => setSharingId(null), [])
  const openShare = useCallback(() => {
    if (open !== null) setSharingId(open.id)
  }, [open])

  const authorOf = (letter: Letter): string => {
    if (letter.senderId === userId) return profile?.fullName ?? 'You'
    return letter.senderName ?? partnerName ?? ''
  }

  const recipientOf = (letter: Letter): string => {
    if (letter.receiverId === userId) return profile?.fullName ?? 'you'
    return letter.receiverName ?? partnerName ?? ''
  }

  function handleOpen(letter: Letter) {
    setOpenId(letter.id)
    if (!letter.isRead) void markRead(letter.id)
  }

  useEffect(() => {
    if (newArrivals.length === 0) return
    const who = partnerName || 'them'
    const message =
      newArrivals.length === 1 ? `New letter from ${who}` : `${newArrivals.length} new letters from ${who}`
    setToast({
      message,
      durationMs: 5000,
      onClick: () => {
        scrollToTop()
        setToast(null)
      },
    })
    clearNewArrivals()
  }, [newArrivals, partnerName, clearNewArrivals])

  if (loading) {
    return <p className="py-20 text-center font-ui text-sm text-ink-muted">Opening the post…</p>
  }

  if (error) {
    return (
      <div className="flex justify-center py-20">
        <ErrorNote>{error}</ErrorNote>
      </div>
    )
  }

  const endedBondNotice = unseenEnd !== null && (
    <div className="mb-8 rounded-letter border border-paper-edge bg-paper-letter px-6 py-4 text-left">
      <p className="font-letter text-ink-letter">
        Your bond with {unseenEnd.partnerName || 'them'} ended. Your letters are in{' '}
        <Link to="/chapters" className="underline underline-offset-4 hover:text-ink-ui">
          Past chapters
        </Link>
        .
      </p>
      <Button variant="quiet" onClick={() => void acknowledgeEnd(unseenEnd.id)} className="mt-1">
        Thanks, I know
      </Button>
    </div>
  )

  // Held and scheduled letters are drawn as the REVERSE of the paper: the
  // paper-app tone the dog-ear's flap already uses for "the other side", no
  // shadow, because they are not on the desk yet. Held has a solid edge
  // (written, waiting); scheduled keeps its dashed one (not yet real).
  const pendingItem = 'rounded-letter border border-paper-edge bg-paper-app px-5 py-4'

  // Held letters live outside any chapter, so this list belongs above the
  // letters.length === 0 branch and renders for bonded and unbonded users
  // alike: a bonded person with leftover held letters must still be able to
  // reach and send them, not just someone who has never bonded.
  const unsent = held.length > 0 && (
    <section className="mt-8 text-left first:mt-0">
      <h2 className="font-ui text-xs tabular-nums text-ink-muted">Not sent yet · {held.length}</h2>
      <ul className="mt-3 space-y-3">
        {held.map((letter) => {
          const expanded = expandedHeldId === letter.id
          const confirmingDelete = confirmingHeldDeleteId === letter.id
          return (
            <li key={letter.id} className={pendingItem}>
              <button
                type="button"
                onClick={() => setExpandedHeldId(expanded ? null : letter.id)}
                aria-expanded={expanded}
                className="w-full text-left"
              >
                <p className="whitespace-pre-wrap break-words font-letter text-[15px] leading-relaxed text-ink-letter">
                  {expanded ? letter.message : snippet(letter.message, 100)}
                </p>
              </button>
              <p className="mt-2 font-ui text-xs tabular-nums text-ink-muted">
                Written {formatLetterDate(letter.createdAt)}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-x-6 gap-y-1">
                {confirmingDelete ? (
                  <>
                    <p className="mr-auto font-ui text-sm text-ink-ui">
                      Delete this letter? This can't be undone.
                    </p>
                    <Button
                      variant="destructive"
                      onClick={() => {
                        setConfirmingHeldDeleteId(null)
                        void deleteForMe(letter.id)
                      }}
                    >
                      Delete letter
                    </Button>
                    <Button variant="quiet" onClick={() => setConfirmingHeldDeleteId(null)}>
                      Keep it
                    </Button>
                  </>
                ) : (
                  <>
                    {hasBond && (
                      <Button
                        variant="primary"
                        onClick={() => {
                          void (async () => {
                            const result = await sendHeld(letter.id)
                            if (!result.ok) setToast({ message: result.error ?? 'That did not work.' })
                          })()
                        }}
                      >
                        Send to {partnerName || 'them'}
                      </Button>
                    )}
                    <Button variant="quiet" onClick={() => setConfirmingHeldDeleteId(letter.id)}>
                      Delete
                    </Button>
                  </>
                )}
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )

  // A letter still waiting for its date, or one that will never arrive
  // because its bond ended first. Both a bond-ending cancellation and an
  // ordinary post-delivery deletion by the receiver set receiverDeletedAt,
  // so a plain non-null check can't tell them apart — cancelledByBondEnding
  // (src/lib/format.ts) compares its date against scheduledFor instead.
  const upcoming = scheduled.length > 0 && (
    <section className="mt-8 text-left first:mt-0">
      <h2 className="font-ui text-xs tabular-nums text-ink-muted">Scheduled · {scheduled.length}</h2>
      <ul className="mt-3 space-y-3">
        {scheduled.map((letter) => {
          const isCancelledByBondEnding = cancelledByBondEnding(
            letter.receiverDeletedAt,
            letter.scheduledFor,
          )
          const confirmingCancel = confirmingScheduledCancelId === letter.id
          return (
            <li key={letter.id} className={`${pendingItem} border-dashed`}>
              <p className="break-words font-letter text-[15px] leading-relaxed text-ink-letter">
                {snippet(letter.message, 100)}
              </p>
              <p className="mt-2 font-ui text-xs tabular-nums text-ink-muted">
                {isCancelledByBondEnding
                  ? 'Not delivered — bond ended'
                  : `Arrives ${formatLetterTimestamp(letter.scheduledFor!)}`}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-x-6 gap-y-1">
                {confirmingCancel ? (
                  <>
                    <p className="mr-auto font-ui text-sm text-ink-ui">
                      {isCancelledByBondEnding
                        ? 'Remove this letter? It was never delivered.'
                        : "Cancel this letter? It won't be sent."}
                    </p>
                    <Button
                      variant="destructive"
                      onClick={() => {
                        setConfirmingScheduledCancelId(null)
                        void deleteForMe(letter.id)
                      }}
                    >
                      {isCancelledByBondEnding ? 'Remove letter' : 'Cancel letter'}
                    </Button>
                    <Button variant="quiet" onClick={() => setConfirmingScheduledCancelId(null)}>
                      Keep it
                    </Button>
                  </>
                ) : (
                  <>
                    {!isCancelledByBondEnding && (
                      <Button variant="quiet" to={`/compose?edit=${letter.id}`}>
                        Edit
                      </Button>
                    )}
                    <Button
                      variant="quiet"
                      onClick={() => setConfirmingScheduledCancelId(letter.id)}
                    >
                      {isCancelledByBondEnding ? 'Remove' : 'Cancel'}
                    </Button>
                  </>
                )}
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )

  const toastNode = (
    <AnimatePresence>
      {toast !== null && (
        <Toast
          key="toast"
          message={toast.message}
          onClick={toast.onClick}
          durationMs={toast.durationMs}
          onDone={() => setToast(null)}
        />
      )}
    </AnimatePresence>
  )

  if (letters.length === 0) {
    const unlinked = profile !== null && profile.partnerId === null

    return (
      <div className="py-24 text-center">
        {endedBondNotice}

        <p className="font-hand text-3xl text-ink-ui">
          {unlinked ? 'Just you so far' : 'No letters yet'}
        </p>
        <p className="mx-auto mt-3 max-w-sm font-letter text-ink-letter">
          {unlinked
            ? 'Send them this link. Once they open it, you can write to each other.'
            : `When ${partnerName || 'they'} write to you, it will arrive here.`}
        </p>

        {unlinked && profile !== null ? (
          <InviteLink inviteCode={profile.inviteCode} />
        ) : (
          <Button variant="primary" to="/compose" className="mt-8">
            Write the first one
          </Button>
        )}

        {archived.length > 0 && (
          <p className="mt-8 font-ui text-sm text-ink-muted">
            Your letters with them are in{' '}
            <Link to="/archive" className="underline underline-offset-4 hover:text-ink-ui">
              Kept
            </Link>
            .
          </p>
        )}

        {past.length > 0 && (
          <p className="mt-8 font-ui text-sm text-ink-muted">
            Letters from a bond that ended are in{' '}
            <Link to="/chapters" className="underline underline-offset-4 hover:text-ink-ui">
              Past chapters
            </Link>
            .
          </p>
        )}

        {(held.length > 0 || scheduled.length > 0) && (
          <div className="mt-12">
            {unsent}
            {upcoming}
          </div>
        )}

        {toastNode}
      </div>
    )
  }

  return (
    <>
      {endedBondNotice}

      {(archived.length > 0 || past.length > 0) && (
        <div className="mb-4 flex justify-end gap-6">
          {archived.length > 0 && (
            <Button variant="quiet" to="/archive">
              Kept
            </Button>
          )}
          {past.length > 0 && (
            <Button variant="quiet" to="/chapters">
              Past chapters
            </Button>
          )}
        </div>
      )}

      {(held.length > 0 || scheduled.length > 0) && (
        <div className="mb-12">
          {unsent}
          {upcoming}
        </div>
      )}

      {/*
        One column, the same 600px as every other screen: a pile of letters
        on a desk, not a grid of tiles.
      */}
      <div className="grid gap-4">
        {letters.map((letter) => (
          <LetterCard
            key={letter.id}
            letter={letter}
            authorName={authorOf(letter)}
            unread={letter.receiverId === userId && !letter.isRead}
            onOpen={handleOpen}
          />
        ))}
      </div>

      {/*
        Rendered only while there may be more to fetch. Unmounting it fires
        the callback ref with null, which disconnects the observer rather
        than leaving it watching a sentinel that will never trigger another
        fetch.
      */}
      {hasMoreLetters && <div ref={sentinelRef} aria-hidden className="h-px" />}
      {loadingMore && (
        <p className="mt-4 text-center font-ui text-xs text-ink-muted">Loading more letters…</p>
      )}

      <ScrollToTopButton raised={toast !== null} />

      <AnimatePresence>
        {open && (
          <LetterModal
            key="letter"
            letter={open}
            authorName={authorOf(open)}
            recipientName={recipientOf(open)}
            archived={false}
            folded={open.acknowledgedAt !== null}
            onFold={
              open.receiverId === userId
                ? () => {
                    void (async () => {
                      const result = await setAcknowledged(open.id, open.acknowledgedAt === null)
                      if (!result.ok) setToast({ message: result.error ?? 'That did not work.' })
                    })()
                  }
                : undefined
            }
            trapActive={sharingId === null}
            onClose={closeLetter}
            onArchive={() => {
              void setArchived(open.id, true)
              setOpenId(null)
            }}
            onDelete={() => {
              void deleteForMe(open.id)
              setOpenId(null)
            }}
            onShare={openShare}
          />
        )}
        {sharing && (
          <ShareModal
            key="share"
            letter={sharing}
            onClose={closeShare}
            onSetShared={(next) => {
              // Deliberately does NOT close the modal. Turning sharing on and
              // immediately dismissing the panel would hide the link at the
              // exact moment the user wanted it.
              void (async () => {
                const result = await setShared(sharing.id, next)
                if (!result.ok) setToast({ message: result.error ?? 'That did not work.' })
              })()
            }}
            onCopied={() => setToast({ message: 'Link copied. Send it to them on WhatsApp' })}
          />
        )}
      </AnimatePresence>
      {toastNode}
    </>
  )
}
