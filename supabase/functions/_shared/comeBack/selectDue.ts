import { addDays, localDate } from './dates.ts'
import type { DueEmail, EmailTemplate, EndedBond, LogEntry } from './types.ts'

export interface DueInput {
  endedBonds: EndedBond[]
  currentlyBonded: ReadonlySet<string> // profile ids with an open bond
  optedOut: ReadonlySet<string>
  templates: EmailTemplate[] // all rows; disabled ones are ignored here
  log: LogEntry[]
  launchDate: string // YYYY-MM-DD
  timeZone: string
  today: string // YYYY-MM-DD in timeZone
  now: string // ISO, for stale 'sending' rows
}

export interface DuePlan {
  send: DueEmail[]
  skip: DueEmail[]
}

const HOUR_MS = 60 * 60 * 1000

interface Candidate {
  email: DueEmail
  isOccasion: boolean
  endedAt: string
  skips: DueEmail[]
}

function byRecipientThenTemplate(a: DueEmail, b: DueEmail): number {
  if (a.recipientId !== b.recipientId) return a.recipientId < b.recipientId ? -1 : 1
  if (a.templateId !== b.templateId) return a.templateId < b.templateId ? -1 : 1
  return 0
}

/** Candidate `a` is preferred over `b`: occasion, then latest endedAt, then templateId. */
function prefer(a: Candidate, b: Candidate): boolean {
  if (a.isOccasion !== b.isOccasion) return a.isOccasion
  if (a.endedAt !== b.endedAt) return a.endedAt > b.endedAt
  return a.email.templateId < b.email.templateId
}

export function selectDue(input: DueInput): DuePlan {
  const { currentlyBonded, optedOut, today, launchDate, timeZone } = input
  const nowMs = new Date(input.now).getTime()
  const year = Number(today.slice(0, 4))

  // 2. Done: sent / skipped / in-flight sending. Failed and stale sending are not.
  const done = new Set<string>()
  // 7. Anti-goal "nobody gets two emails in one day": a recipient already emailed
  // today (sent, or sending and not stale) is dropped, so a re-run never sends the
  // candidate that lost rule 6 earlier today. Skipped and failed rows do not count.
  const emailedToday = new Set<string>()
  for (const e of input.log) {
    const inFlight = e.status === 'sending' && nowMs - new Date(e.createdAt).getTime() <= HOUR_MS
    if ((e.status === 'sent' || inFlight) && localDate(e.createdAt, timeZone) === today) {
      emailedToday.add(e.recipientId)
    }
    const live = e.status === 'sent' || e.status === 'skipped' || inFlight
    if (live) done.add(`${e.recipientId}|${e.bondId}|${e.templateId}|${e.occurrence}`)
  }
  const isDone = (recipientId: string, bondId: string, templateId: string, occurrence: number) =>
    done.has(`${recipientId}|${bondId}|${templateId}|${occurrence}`)

  const enabled = input.templates.filter((t) => t.enabled)
  const steps = enabled.filter((t) => t.kind === 'sequence' && t.sendAfterDays !== null)
  const allSteps = input.templates.filter((t) => t.kind === 'sequence' && t.sendAfterDays !== null)
  const minStepDays = steps.length === 0 ? 0 : Math.min(...steps.map((t) => t.sendAfterDays ?? 0))
  const todayMonth = Number(today.slice(5, 7))
  const todayDay = Number(today.slice(8, 10))
  const occasions = enabled.filter(
    (t) => t.kind === 'occasion' && t.occasionMonth === todayMonth && t.occasionDay === todayDay,
  )

  // 1. Most recent bond per unordered pair.
  const latest = new Map<string, { bond: EndedBond; lowerId: string; upperId: string }>()
  for (const bond of input.endedBonds) {
    if (bond.lowerId === null || bond.upperId === null) continue
    const key = [bond.lowerId, bond.upperId].sort().join('|')
    const existing = latest.get(key)
    if (existing === undefined || bond.endedAt > existing.bond.endedAt) {
      latest.set(key, { bond, lowerId: bond.lowerId, upperId: bond.upperId })
    }
  }

  const chosen = new Map<string, Candidate>()
  const orderSkips: DueEmail[] = []
  for (const { bond, lowerId, upperId } of latest.values()) {
    if (currentlyBonded.has(lowerId) || currentlyBonded.has(upperId)) continue

    // 3. Sequence start.
    const ended = localDate(bond.endedAt, timeZone)
    const start = ended > launchDate ? ended : launchDate

    for (const [recipientId, otherId] of [
      [lowerId, upperId],
      [upperId, lowerId],
    ]) {
      if (optedOut.has(recipientId) || emailedToday.has(recipientId)) continue
      const make = (templateId: string, occurrence: number): DueEmail => ({
        recipientId,
        otherId,
        bondId: bond.id,
        templateId,
        occurrence,
      })
      const candidates: Candidate[] = []

      // 4a. Order guard: a step at or below the furthest DONE step must never be
      // sent (it would arrive after a later one: a step added or re-enabled below
      // a sent one, a stale 'sending' row, a re-seeded step). Unlike the skips that
      // travel with a chosen candidate, these are emitted for the pair regardless
      // of whether it has a candidate today, so they get recorded and stay settled.
      let maxDone = -1
      for (const t of allSteps) {
        if (isDone(recipientId, bond.id, t.id, 0)) maxDone = Math.max(maxDone, t.sendAfterDays ?? 0)
      }
      const behind = steps.filter(
        (t) => (t.sendAfterDays ?? 0) <= maxDone && !isDone(recipientId, bond.id, t.id, 0),
      )
      for (const t of behind) orderSkips.push(make(t.id, 0))

      // 4. Sequence: the furthest-along overdue step wins, earlier ones are skipped.
      const overdue = steps
        .filter(
          (t) =>
            (t.sendAfterDays ?? 0) > maxDone &&
            today >= addDays(start, t.sendAfterDays ?? 0) &&
            !isDone(recipientId, bond.id, t.id, 0),
        )
        .sort((a, b) => (b.sendAfterDays ?? 0) - (a.sendAfterDays ?? 0))
      if (overdue.length > 0) {
        candidates.push({
          email: make(overdue[0].id, 0),
          isOccasion: false,
          endedAt: bond.endedAt,
          skips: overdue.slice(1).map((t) => make(t.id, 0)),
        })
      }

      // 5. Occasion.
      if (today >= addDays(start, minStepDays)) {
        for (const t of occasions) {
          if (isDone(recipientId, bond.id, t.id, year)) continue
          candidates.push({
            email: make(t.id, year),
            isOccasion: true,
            endedAt: bond.endedAt,
            skips: [],
          })
        }
      }

      // 6. One per recipient.
      for (const c of candidates) {
        const current = chosen.get(recipientId)
        if (current === undefined || prefer(c, current)) chosen.set(recipientId, c)
      }
    }
  }

  const send: DueEmail[] = []
  const skip: DueEmail[] = []
  for (const c of chosen.values()) {
    send.push(c.email)
    skip.push(...c.skips)
  }
  skip.push(...orderSkips)
  return { send: send.sort(byRecipientThenTemplate), skip: skip.sort(byRecipientThenTemplate) }
}
