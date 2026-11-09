import { Link } from 'react-router-dom'
import { useBonds } from '../hooks/useBonds'
import { PaperTexture } from '../design/PaperTexture'
import { Button } from '../components/Button'
import { ErrorNote } from '../components/ErrorNote'

function chapterDates(startedAt: string, endedAt: string | null): string {
  const format = (iso: string) =>
    new Date(iso).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
  if (endedAt === null) return `since ${format(startedAt)}`
  return `${format(startedAt)} – ${format(endedAt)}`
}

export default function Chapters() {
  const { past, loading, error } = useBonds()

  if (loading) {
    return <p className="py-20 text-center font-ui text-sm text-ink-muted">One moment…</p>
  }

  if (error !== null) {
    return (
      <div className="flex justify-center py-20">
        <ErrorNote>{error}</ErrorNote>
      </div>
    )
  }

  if (past.length === 0) {
    return (
      <div className="py-24 text-center">
        <p className="font-hand text-3xl text-ink-ui">No past chapters</p>
        <Button variant="quiet" to="/" className="mt-6">
          Back to your letters
        </Button>
      </div>
    )
  }

  return (
    <>
      <div className="mb-6 flex items-baseline justify-between">
        <h1 className="font-hand text-3xl text-ink-ui">Past chapters</h1>
        <Button variant="quiet" to="/">
          Back
        </Button>
      </div>

      {/*
        A table of contents, not a stack of boxes: one sheet, a hairline
        between entries, the way the front of a kept notebook lists what is in
        it. This is a keepsake, so it is quieter than the inbox.
      */}
      <PaperTexture className="px-6 py-2 sm:px-8">
        <ul className="divide-y divide-paper-edge">
          {past.map((bond) => (
            <li key={bond.id}>
              <Link to={`/chapters/${bond.id}`} className="group block py-5">
                <span className="font-hand text-2xl text-ink-ui decoration-paper-edge underline-offset-4 group-hover:underline">
                  {bond.partnerName || 'Someone'}
                </span>
                <p className="mt-1 font-ui text-xs tabular-nums text-ink-muted">
                  {bond.letterCount} {bond.letterCount === 1 ? 'letter' : 'letters'} ·{' '}
                  {chapterDates(bond.startedAt, bond.endedAt)}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      </PaperTexture>
    </>
  )
}
