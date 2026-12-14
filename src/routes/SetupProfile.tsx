import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { PaperTexture } from '../design/PaperTexture'
import { useAuth } from '../auth/useAuth'
import { profileRepository } from '../data'
import { Button } from '../components/Button'
import { ErrorNote } from '../components/ErrorNote'
import { fieldStyles, labelStyles } from '../components/styles'

interface LocationState {
  from?: string
}

export default function SetupProfile() {
  const { userId, refreshProfile } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  // Where they were headed before setup interrupted them — an invite link,
  // usually. Falls back to the inbox for someone who came here directly.
  const from = (location.state as LocationState | null)?.from ?? '/'
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    if (userId === null) return
    setBusy(true)
    setError(null)
    const result = await profileRepository.updateName(userId, name)
    if (result.error !== null) {
      setBusy(false)
      setError(result.error)
      return
    }
    await refreshProfile()
    setBusy(false)
    navigate(from, { replace: true })
  }

  return (
    <div className="mx-auto max-w-[420px] pt-10">
      <PaperTexture className="p-6 sm:p-10">
        <h1 className="font-hand text-4xl text-ink-ui">What should they call you?</h1>
        <p className="mt-2 font-letter text-ink-letter">
          This is the name signed at the bottom of every letter you write.
        </p>

        <form onSubmit={handleSubmit} className="mt-8">
          <label htmlFor="name" className={labelStyles}>
            Your name
          </label>
          <input
            id="name"
            type="text"
            required
            autoFocus
            value={name}
            onChange={(e) => {
              setName(e.target.value)
              if (error) setError(null)
            }}
            className={`mt-2 ${fieldStyles}`}
          />

          {error && <ErrorNote className="mt-4">{error}</ErrorNote>}

          <Button
            variant="primary"
            type="submit"
            disabled={busy || name.trim().length === 0}
            className="mt-6 w-full"
          >
            {busy ? 'One moment…' : 'Continue'}
          </Button>
        </form>
      </PaperTexture>
    </div>
  )
}
