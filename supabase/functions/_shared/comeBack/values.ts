import type { EndedBond } from './types.ts'
import { localDate } from './dates.ts'

export interface ChapterLetter {
  senderId: string | null
  receiverId: string | null
  message: string
  createdAt: string
  scheduledFor: string | null
  senderDeletedAt: string | null
  receiverDeletedAt: string | null
}

export interface TemplateValues {
  recipient_name: string | null
  their_name: string | null
  letter_count: string
  first_letter_date: string | null
  chapter_length: string | null
  first_line: string | null
}

const DAY_MS = 86_400_000
const MAX_LINE = 120

function cleanName(name: string | null): string | null {
  const t = (name ?? '').trim()
  return t === '' ? null : t
}

function firstLine(message: string): string | null {
  const flat = message.replace(/\s+/g, ' ').trim()
  if (flat === '') return null
  if (flat.length <= MAX_LINE) return flat
  const cut = flat.lastIndexOf(' ', MAX_LINE)
  const head = cut > 0 ? flat.slice(0, cut) : flat.slice(0, MAX_LINE)
  return `${head.trimEnd()}…`
}

function chapterLength(startedAt: string, endedAt: string): string | null {
  const ms = new Date(endedAt).getTime() - new Date(startedAt).getTime()
  if (Number.isNaN(ms) || ms < 0) return null
  const days = Math.floor(ms / DAY_MS)
  if (days < 31) return days === 1 ? '1 day' : `${days} days`
  if (days < 365) {
    const months = Math.max(1, Math.floor(days / 30.44))
    return months === 1 ? '1 month' : `${months} months`
  }
  const years = Math.floor(days / 365)
  return years === 1 ? '1 year' : `${years} years`
}

export function buildValues(args: {
  recipientId: string
  recipientName: string
  theirName: string | null
  bond: EndedBond
  letters: ChapterLetter[] // already filtered to bond_id = bond.id
  timeZone: string
}): TemplateValues {
  const { recipientId, bond, timeZone } = args
  const delivered = args.letters
    .filter((l) => l.scheduledFor === null || l.scheduledFor <= bond.endedAt)
    .sort((a, b) => (a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0))

  const first = delivered[0]
  const firstDate =
    first === undefined
      ? null
      : new Intl.DateTimeFormat('en-GB', { timeZone, day: 'numeric', month: 'long' }).format(
          new Date(`${localDate(first.createdAt, timeZone)}T12:00:00Z`),
        )

  const keptByRecipient = delivered.find((l) => {
    if (l.senderId === recipientId) return l.senderDeletedAt === null
    if (l.receiverId === recipientId) return l.receiverDeletedAt === null
    return true
  })

  return {
    recipient_name: cleanName(args.recipientName),
    their_name: cleanName(args.theirName),
    letter_count: String(delivered.length),
    first_letter_date: firstDate,
    chapter_length: chapterLength(bond.startedAt, bond.endedAt),
    first_line: keptByRecipient === undefined ? null : firstLine(keptByRecipient.message),
  }
}
