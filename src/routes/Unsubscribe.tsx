import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { PaperTexture } from '../design/PaperTexture'
import { Button } from '../components/Button'
import { ErrorNote } from '../components/ErrorNote'
import { emailRepository } from '../data'

type Status = 'idle' | 'working' | 'done'

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-paper-app px-6">
      {children}
    </div>
  )
}

export default function Unsubscribe() {
  const [params] = useSearchParams()
  const profileId = params.get('u') ?? ''
  const token = params.get('t') ?? ''
  const [status, setStatus] = useState<Status>('idle')
  const [error, setError] = useState<string | null>(null)

  if (profileId === '' || token === '') {
    return (
      <Shell>
        <p className="font-hand text-3xl text-ink-ui">This link is incomplete.</p>
      </Shell>
    )
  }

  if (status === 'done') {
    return (
      <Shell>
        <div className="text-center">
          <p className="font-hand text-3xl text-ink-ui">Done. No more emails.</p>
          <p className="mx-auto mt-3 max-w-sm font-letter text-ink-letter">
            If you change your mind, the app is still here.
          </p>
        </div>
      </Shell>
    )
  }

  const stop = async () => {
    setStatus('working')
    setError(null)
    const result = await emailRepository.unsubscribe(profileId, token)
    if (result.error !== null) {
      setError(result.error)
      setStatus('idle')
      return
    }
    setStatus('done')
  }

  return (
    <Shell>
      <div className="w-full max-w-[600px]">
        <PaperTexture className="p-6 text-center sm:p-12">
          <p className="font-hand text-3xl text-ink-ui">Stop emails from Dear Jee?</p>
          <p className="mx-auto mt-3 max-w-sm font-letter text-ink-letter">
            You won't hear from us again. Your letters stay exactly where they are.
          </p>
          {error !== null && <ErrorNote className="mt-6 text-left">{error}</ErrorNote>}
          <div className="mt-8">
            <Button variant="primary" onClick={stop} disabled={status === 'working'}>
              Stop the emails
            </Button>
          </div>
        </PaperTexture>
      </div>
    </Shell>
  )
}
