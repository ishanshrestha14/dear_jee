import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { PaperTexture } from '../design/PaperTexture'
import { useAuth } from '../auth/useAuth'
import { useBonds } from '../hooks/useBonds'
import { profileRepository } from '../data'
import { isSupabaseConfigured } from '../data/supabaseClient'
import { Button } from '../components/Button'
import { ErrorNote } from '../components/ErrorNote'
import { fieldStyles, labelStyles } from '../components/styles'

export default function Settings() {
  const { userId, profile, partnerName, signOut, refreshProfile } = useAuth()
  const { current, loading, error: bondError, unlink } = useBonds()
  const navigate = useNavigate()
  const [name, setName] = useState(profile?.fullName ?? '')
  const [saving, setSaving] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  async function saveName() {
    if (userId === null) return
    setSaving(true)
    setError(null)
    const result = await profileRepository.updateName(userId, name)
    setSaving(false)
    if (result.error !== null) {
      setError(result.error)
      return
    }
    await refreshProfile()
    setNotice('Saved')
  }

  async function endBond() {
    setError(null)
    const result = await unlink()
    if (!result.ok) {
      setError(result.error ?? 'That did not work.')
      return
    }
    setConfirming(false)
    navigate('/', { replace: true })
  }

  // Section headings are read-weight ink: these are places you act, and
  // muted 12px tracked labels made them look like footnotes.
  const sectionHeading = 'font-ui text-sm font-medium text-ink-ui'

  return (
    <div className="mx-auto max-w-[600px] pt-4">
      <PaperTexture className="p-6 sm:p-12">
        <h1 className="font-hand text-3xl text-ink-ui">You</h1>

        <section className="mt-8">
          <label htmlFor="name" className={labelStyles}>
            Your name
          </label>
          <p className="mt-1 font-ui text-xs text-ink-muted">Signed at the bottom of your letters</p>
          <input
            id="name"
            type="text"
            value={name}
            onChange={(event) => {
              setName(event.target.value)
              setNotice(null)
            }}
            className={`mt-2 ${fieldStyles}`}
          />
          <div className="mt-4 flex items-center gap-4">
            <Button
              variant="primary"
              onClick={() => void saveName()}
              disabled={saving || name.trim().length === 0 || name === profile?.fullName}
            >
              {saving ? 'One moment…' : 'Save'}
            </Button>
            {notice !== null && (
              <p role="status" className="font-ui text-xs text-ink-muted">
                {notice}
              </p>
            )}
          </div>
        </section>

        <section className="mt-10 border-t border-paper-edge pt-8">
          <h2 className={sectionHeading}>Your bond</h2>
          {loading ? (
            <p className="mt-2 font-ui text-sm text-ink-muted">One moment…</p>
          ) : bondError !== null ? (
            <ErrorNote className="mt-2">{bondError}</ErrorNote>
          ) : current === null ? (
            <p className="mt-2 font-letter text-ink-letter">You are not connected to anyone.</p>
          ) : (
            <>
              <p className="mt-2 font-letter text-ink-letter">You and {partnerName || 'them'}.</p>
              {confirming ? (
                <div className="mt-4">
                  <p className="font-letter text-ink-letter">
                    {partnerName || 'They'} keeps every letter, and so do you — they move
                    to Past chapters. Both of you can bond with someone else afterwards.
                    This cannot be undone.
                  </p>
                  {/*
                    The irreversible button is full ink, never accent: accent is
                    Save, and End this bond must not look like Save.
                  */}
                  <div className="mt-4 flex flex-wrap items-center gap-x-6">
                    <Button variant="destructive" onClick={() => void endBond()}>
                      End this bond
                    </Button>
                    <Button
                      variant="quiet"
                      onClick={() => {
                        setConfirming(false)
                        setError(null)
                      }}
                    >
                      Keep it
                    </Button>
                  </div>
                </div>
              ) : (
                <Button variant="quiet" onClick={() => setConfirming(true)} className="mt-2">
                  End this bond
                </Button>
              )}
            </>
          )}
        </section>

        {error !== null && <ErrorNote className="mt-6">{error}</ErrorNote>}

        {isSupabaseConfigured() && (
          <section className="mt-10 border-t border-paper-edge pt-6">
            <Button variant="quiet" onClick={() => void signOut()}>
              Sign out
            </Button>
          </section>
        )}
      </PaperTexture>
    </div>
  )
}
