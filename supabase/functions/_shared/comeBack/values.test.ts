import { describe, expect, it } from 'vitest'
import { buildValues, type ChapterLetter } from './values.ts'
import type { EndedBond } from './types.ts'

const TZ = 'Asia/Kathmandu'

const bond: EndedBond = {
  id: 'b1',
  lowerId: 'me',
  upperId: 'them',
  startedAt: '2026-01-01T00:00:00Z',
  endedAt: '2026-03-01T00:00:00Z',
}

function letter(over: Partial<ChapterLetter> = {}): ChapterLetter {
  return {
    senderId: 'them',
    receiverId: 'me',
    message: 'Hello there',
    createdAt: '2026-01-10T06:00:00Z',
    scheduledFor: null,
    senderDeletedAt: null,
    receiverDeletedAt: null,
    ...over,
  }
}

function build(over: { letters?: ChapterLetter[]; bond?: Partial<EndedBond>; recipientName?: string; theirName?: string | null } = {}) {
  return buildValues({
    recipientId: 'me',
    recipientName: over.recipientName ?? 'Ishan',
    theirName: over.theirName === undefined ? 'Jee' : over.theirName,
    bond: { ...bond, ...over.bond },
    letters: over.letters ?? [letter()],
    timeZone: TZ,
  })
}

describe('buildValues', () => {
  it('counts only delivered letters', () => {
    const v = build({
      letters: [
        letter(),
        letter({ scheduledFor: '2026-02-01T00:00:00Z' }),
        letter({ scheduledFor: '2026-03-01T00:00:00Z' }),
        letter({ scheduledFor: '2026-04-01T00:00:00Z' }),
      ],
    })
    expect(v.letter_count).toBe('3')
  })

  it('first_letter_date is the Nepal date, formatted "14 March"', () => {
    // 20:00Z on 13 March is 01:45 on 14 March in Kathmandu
    const v = build({ letters: [letter({ createdAt: '2026-03-13T20:00:00Z' })], bond: { endedAt: '2026-06-01T00:00:00Z' } })
    expect(v.first_letter_date).toBe('14 March')
  })

  it('first_line skips a letter the recipient deleted, but not one only the other side deleted', () => {
    const deletedByMe = letter({ message: 'gone', createdAt: '2026-01-02T00:00:00Z', receiverDeletedAt: '2026-01-05T00:00:00Z' })
    const deletedByThem = letter({ message: 'kept', createdAt: '2026-01-03T00:00:00Z', senderDeletedAt: '2026-01-05T00:00:00Z' })
    const later = letter({ message: 'later', createdAt: '2026-01-04T00:00:00Z' })
    expect(build({ letters: [later, deletedByThem, deletedByMe] }).first_line).toBe('kept')
    // recipient as sender uses senderDeletedAt
    const mine = letter({ senderId: 'me', receiverId: 'them', message: 'mine', senderDeletedAt: '2026-01-05T00:00:00Z', createdAt: '2026-01-01T00:00:00Z' })
    expect(build({ letters: [mine, later] }).first_line).toBe('later')
  })

  it('first_line cuts at a word boundary under 120 chars and appends …', () => {
    const msg = `  ${'word '.repeat(40)}\n\n end  `
    const v = build({ letters: [letter({ message: msg })] })
    expect(v.first_line).not.toBeNull()
    const line = v.first_line as string
    expect(line.endsWith('…')).toBe(true)
    expect(line.length).toBeLessThanOrEqual(121)
    expect(line).toBe(`${'word '.repeat(23)}word…`)
    expect(build({ letters: [letter({ message: 'a\n  b' })] }).first_line).toBe('a b')
  })

  it('chapter_length: 1 day, 30 days, 1 month, 9 months, 2 years', () => {
    const len = (days: number) =>
      build({ bond: { startedAt: '2026-01-01T00:00:00Z', endedAt: new Date(Date.UTC(2026, 0, 1) + days * 86400000).toISOString() } }).chapter_length
    expect(len(1)).toBe('1 day')
    expect(len(30)).toBe('30 days')
    expect(len(31)).toBe('1 month')
    expect(len(275)).toBe('9 months')
    expect(len(730)).toBe('2 years')
    expect(len(365)).toBe('1 year')
  })

  it('an empty or whitespace recipient name is null', () => {
    expect(build({ recipientName: '   ' }).recipient_name).toBeNull()
    expect(build({ theirName: '' }).their_name).toBeNull()
    expect(build({ recipientName: '  Ishan ' }).recipient_name).toBe('Ishan')
  })

  it('no letters: count "0", date and first_line null', () => {
    const v = build({ letters: [] })
    expect(v.letter_count).toBe('0')
    expect(v.first_letter_date).toBeNull()
    expect(v.first_line).toBeNull()
  })
})
