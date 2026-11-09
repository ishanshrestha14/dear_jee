import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { PaperTexture } from '../design/PaperTexture'
import { useAuth } from '../auth/useAuth'
import { Button } from '../components/Button'
import { ErrorNote } from '../components/ErrorNote'
import { fieldStyles, labelStyles } from '../components/styles'

type Mode = 'signIn' | 'signUp'

interface LocationState {
  from?: string
}

export default function AuthScreen() {
  const { signIn, signUp } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as LocationState | null)?.from ?? '/'

  const [mode, setMode] = useState<Mode>('signIn')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    const result = mode === 'signIn' ? await signIn(email, password) : await signUp(email, password)
    setBusy(false)
    if (result.ok) navigate(from, { replace: true })
    else setError(result.error ?? 'That did not work.')
  }

  return (
    <div className="mx-auto max-w-[420px] pt-10">
      <PaperTexture className="p-6 sm:p-10">
        <h1 className="font-hand text-4xl text-ink-ui">Dear Jee</h1>
        <p className="mt-2 font-letter text-ink-letter">Letters, for the two of you.</p>

        <form onSubmit={handleSubmit} className="mt-8 space-y-6">
          <div>
            <label htmlFor="email" className={labelStyles}>
              Email
            </label>
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={`mt-2 ${fieldStyles}`}
            />
          </div>

          <div>
            <label htmlFor="password" className={labelStyles}>
              Password
            </label>
            <input
              id="password"
              type="password"
              required
              minLength={6}
              autoComplete={mode === 'signIn' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={`mt-2 ${fieldStyles}`}
            />
          </div>

          {error && <ErrorNote>{error}</ErrorNote>}

          <Button variant="primary" type="submit" disabled={busy} className="w-full">
            {busy ? 'One moment…' : mode === 'signIn' ? 'Sign in' : 'Create account'}
          </Button>
        </form>

        <Button
          variant="quiet"
          onClick={() => {
            setMode(mode === 'signIn' ? 'signUp' : 'signIn')
            setError(null)
          }}
          className="mt-4"
        >
          {mode === 'signIn' ? 'Need an account?' : 'Already have an account?'}
        </Button>
      </PaperTexture>
    </div>
  )
}
