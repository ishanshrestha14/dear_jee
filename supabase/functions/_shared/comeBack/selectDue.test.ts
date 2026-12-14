import { describe, expect, it } from 'vitest'
import { selectDue } from './selectDue.ts'
import type { DueInput } from './selectDue.ts'
import type { EmailTemplate, EndedBond, LogEntry, LogStatus } from './types.ts'

function bond(
  id: string,
  lowerId: string | null,
  upperId: string | null,
  endedAt: string,
): EndedBond {
  return { id, lowerId, upperId, startedAt: '2025-01-01T00:00:00Z', endedAt }
}

function tpl(over: Partial<EmailTemplate> & { id: string }): EmailTemplate {
  return {
    campaign: 'come-back',
    kind: 'sequence',
    sendAfterDays: null,
    occasionMonth: null,
    occasionDay: null,
    subject: 's',
    headline: 'h',
    body: 'b',
    buttonLabel: 'go',
    enabled: true,
    ...over,
  }
}

function step(id: string, days: number, enabled = true): EmailTemplate {
  return tpl({ id, sendAfterDays: days, enabled })
}

const seeded = (): EmailTemplate[] => [
  step('step-1', 1),
  step('step-3', 3),
  step('step-7', 7),
  tpl({ id: 'christmas', kind: 'occasion', occasionMonth: 12, occasionDay: 25 }),
  tpl({ id: 'new-year', kind: 'occasion', occasionMonth: 1, occasionDay: 1 }),
]

function log(
  recipientId: string,
  bondId: string,
  templateId: string,
  status: LogStatus,
  createdAt = '2026-03-01T00:00:00Z',
  occurrence = 0,
): LogEntry {
  return { recipientId, bondId, templateId, occurrence, status, createdAt }
}

function input(over: Partial<DueInput> = {}): DueInput {
  return {
    endedBonds: [],
    currentlyBonded: new Set(),
    optedOut: new Set(),
    templates: seeded(),
    log: [],
    launchDate: '2026-01-01',
    timeZone: 'Asia/Kathmandu',
    today: '2026-03-05',
    now: '2026-03-05T06:00:00Z',
    ...over,
  }
}

function shape(list: { recipientId: string; templateId: string; occurrence: number }[]) {
  return list.map(({ recipientId, templateId, occurrence }) => ({
    recipientId,
    templateId,
    occurrence,
  }))
}

const ENDED = '2026-03-01T06:00:00Z' // 1 March in Nepal

describe('selectDue', () => {
  it('sends step 1 to both members on day 1, nothing on day 0', () => {
    const endedBonds = [bond('b1', 'a', 'b', ENDED)]
    const day0 = selectDue(input({ endedBonds, today: '2026-03-01' }))
    expect(day0).toEqual({ send: [], skip: [] })
    const day1 = selectDue(input({ endedBonds, today: '2026-03-02' }))
    expect(shape(day1.send)).toEqual([
      { recipientId: 'a', templateId: 'step-1', occurrence: 0 },
      { recipientId: 'b', templateId: 'step-1', occurrence: 0 },
    ])
    expect(day1.send[0]).toMatchObject({ otherId: 'b', bondId: 'b1' })
    expect(day1.send[1]).toMatchObject({ otherId: 'a', bondId: 'b1' })
    expect(day1.skip).toEqual([])
  })

  it('counts days from the Nepal date', () => {
    const endedBonds = [bond('b1', 'a', 'b', '2026-03-01T19:00:00Z')] // 2 March in Nepal
    expect(selectDue(input({ endedBonds, today: '2026-03-02' })).send).toEqual([])
    const r = selectDue(input({ endedBonds, today: '2026-03-03' }))
    expect(shape(r.send).map((e) => e.templateId)).toEqual(['step-1', 'step-1'])
  })

  it('a bond that ended before launch gets step 1 one day after launch, then days 3 and 7', () => {
    const endedBonds = [bond('b1', 'a', 'b', '2025-06-01T00:00:00Z')]
    const run = (today: string, logged: LogEntry[] = []) =>
      shape(selectDue(input({ endedBonds, today, log: logged })).send).filter(
        (e) => e.recipientId === 'a',
      )
    expect(run('2026-01-01')).toEqual([])
    expect(run('2026-01-02')).toEqual([{ recipientId: 'a', templateId: 'step-1', occurrence: 0 }])
    const l1 = [log('a', 'b1', 'step-1', 'sent')]
    expect(run('2026-01-03', l1)).toEqual([])
    expect(run('2026-01-04', l1)).toEqual([{ recipientId: 'a', templateId: 'step-3', occurrence: 0 }])
    const l3 = [...l1, log('a', 'b1', 'step-3', 'sent')]
    expect(run('2026-01-07', l3)).toEqual([])
    expect(run('2026-01-08', l3)).toEqual([{ recipientId: 'a', templateId: 'step-7', occurrence: 0 }])
  })

  it('catch-up: on day 5 with nothing logged, sends the day-3 step and skips the day-1 step', () => {
    const endedBonds = [bond('b1', 'a', 'b', ENDED)]
    const r = selectDue(input({ endedBonds, today: '2026-03-06' }))
    expect(shape(r.send)).toEqual([
      { recipientId: 'a', templateId: 'step-3', occurrence: 0 },
      { recipientId: 'b', templateId: 'step-3', occurrence: 0 },
    ])
    expect(shape(r.skip)).toEqual([
      { recipientId: 'a', templateId: 'step-1', occurrence: 0 },
      { recipientId: 'b', templateId: 'step-1', occurrence: 0 },
    ])
  })

  it('does not resend a sent step; does resend a failed one; treats a 2-hour-old sending row as failed and a 10-minute-old one as in flight', () => {
    const endedBonds = [bond('b1', 'a', 'b', ENDED)]
    const today = '2026-03-02'
    const now = '2026-03-02T06:00:00Z'
    const ids = (logged: LogEntry[]) =>
      shape(selectDue(input({ endedBonds, today, now, log: logged })).send).map((e) => e.recipientId)

    expect(ids([log('a', 'b1', 'step-1', 'sent')])).toEqual(['b'])
    expect(ids([log('a', 'b1', 'step-1', 'skipped')])).toEqual(['b'])
    expect(ids([log('a', 'b1', 'step-1', 'failed')])).toEqual(['a', 'b'])
    expect(ids([log('a', 'b1', 'step-1', 'sending', '2026-03-02T04:00:00Z')])).toEqual(['a', 'b'])
    expect(ids([log('a', 'b1', 'step-1', 'sending', '2026-03-02T05:50:00Z')])).toEqual(['b'])
  })

  it('a disabled step is neither sent nor skipped nor counted for catch-up', () => {
    const endedBonds = [bond('b1', 'a', 'b', ENDED)]
    const templates = [step('step-1', 1), step('step-3', 3, false), step('step-7', 7)]
    const r = selectDue(input({ endedBonds, templates, today: '2026-03-05' }))
    expect(shape(r.send).map((e) => e.templateId)).toEqual(['step-1', 'step-1'])
    expect(r.skip).toEqual([])
  })

  it('stops when either member is currently bonded, opted out (that recipient only), or deleted (null id)', () => {
    const today = '2026-03-02'
    const endedBonds = [bond('b1', 'a', 'b', ENDED)]
    expect(selectDue(input({ endedBonds, today, currentlyBonded: new Set(['b']) }))).toEqual({
      send: [],
      skip: [],
    })
    const opted = selectDue(input({ endedBonds, today, optedOut: new Set(['a']) }))
    expect(shape(opted.send)).toEqual([{ recipientId: 'b', templateId: 'step-1', occurrence: 0 }])
    expect(selectDue(input({ endedBonds: [bond('b2', 'a', null, ENDED)], today }))).toEqual({
      send: [],
      skip: [],
    })
    expect(selectDue(input({ endedBonds: [bond('b3', null, 'b', ENDED)], today }))).toEqual({
      send: [],
      skip: [],
    })
  })

  it('only the latest bond between the same pair counts', () => {
    const endedBonds = [
      bond('old', 'a', 'b', '2026-01-10T00:00:00Z'),
      bond('new', 'b', 'a', '2026-03-01T06:00:00Z'),
    ]
    const r = selectDue(input({ endedBonds, today: '2026-03-02' }))
    expect(r.send.map((e) => e.bondId)).toEqual(['new', 'new'])
    expect(shape(r.send).map((e) => e.templateId)).toEqual(['step-1', 'step-1'])
    expect(r.skip).toEqual([])
  })

  it('Christmas: sends occurrence 2026 on 2026-12-25 to a bond that ended in June, and nothing on the 26th', () => {
    const endedBonds = [bond('b1', 'a', 'b', '2026-06-01T06:00:00Z')]
    const sentSteps = ['a', 'b'].flatMap((r) =>
      ['step-1', 'step-3', 'step-7'].map((t) => log(r, 'b1', t, 'sent')),
    )
    const xmas = selectDue(input({ endedBonds, log: sentSteps, today: '2026-12-25' }))
    expect(shape(xmas.send)).toEqual([
      { recipientId: 'a', templateId: 'christmas', occurrence: 2026 },
      { recipientId: 'b', templateId: 'christmas', occurrence: 2026 },
    ])
    const next = selectDue(input({ endedBonds, log: sentSteps, today: '2026-12-26' }))
    expect(next).toEqual({ send: [], skip: [] })
  })

  it('Christmas every year: already sent for 2026, due again on 2027-12-25', () => {
    const endedBonds = [bond('b1', 'a', 'b', '2026-06-01T06:00:00Z')]
    const logged = ['a', 'b'].flatMap((r) => [
      ...['step-1', 'step-3', 'step-7'].map((t) => log(r, 'b1', t, 'sent')),
      log(r, 'b1', 'christmas', 'sent', '2026-12-25T01:00:00Z', 2026),
    ])
    expect(selectDue(input({ endedBonds, log: logged, today: '2026-12-25' }))).toEqual({
      send: [],
      skip: [],
    })
    const r = selectDue(input({ endedBonds, log: logged, today: '2027-12-25' }))
    expect(shape(r.send)).toEqual([
      { recipientId: 'a', templateId: 'christmas', occurrence: 2027 },
      { recipientId: 'b', templateId: 'christmas', occurrence: 2027 },
    ])
  })

  it('no Christmas email for a bond that ended on 25 December; one that ended on 24 December gets it on the 25th, with step 1 deferred to the 26th', () => {
    const ended25 = [bond('b1', 'a', 'b', '2026-12-25T06:00:00Z')]
    expect(selectDue(input({ endedBonds: ended25, today: '2026-12-25' }))).toEqual({
      send: [],
      skip: [],
    })

    const ended24 = [bond('b2', 'a', 'b', '2026-12-24T06:00:00Z')]
    const on25 = selectDue(input({ endedBonds: ended24, today: '2026-12-25' }))
    expect(shape(on25.send)).toEqual([
      { recipientId: 'a', templateId: 'christmas', occurrence: 2026 },
      { recipientId: 'b', templateId: 'christmas', occurrence: 2026 },
    ])
    expect(on25.skip).toEqual([])
    const logged = ['a', 'b'].map((r) => log(r, 'b2', 'christmas', 'sent', '2026-12-25T01:00:00Z', 2026))
    const on26 = selectDue(input({ endedBonds: ended24, log: logged, today: '2026-12-26' }))
    expect(shape(on26.send).map((e) => e.templateId)).toEqual(['step-1', 'step-1'])
  })

  it('no New Year email for one that ended on 1 January', () => {
    const endedBonds = [bond('b1', 'a', 'b', '2026-12-31T20:00:00Z')] // 1 Jan 2027 in Nepal
    const r = selectDue(input({ endedBonds, launchDate: '2026-01-01', today: '2027-01-01' }))
    expect(r).toEqual({ send: [], skip: [] })
  })

  it('occasion beats a sequence step on the same day; the step is deferred, not skipped, and sent the next day', () => {
    const endedBonds = [bond('b1', 'a', 'b', '2026-12-22T06:00:00Z')]
    const on25 = selectDue(input({ endedBonds, today: '2026-12-25' }))
    expect(shape(on25.send)).toEqual([
      { recipientId: 'a', templateId: 'christmas', occurrence: 2026 },
      { recipientId: 'b', templateId: 'christmas', occurrence: 2026 },
    ])
    expect(on25.skip).toEqual([])
    const logged = ['a', 'b'].map((r) => log(r, 'b1', 'christmas', 'sent', '2026-12-25T01:00:00Z', 2026))
    const on26 = selectDue(input({ endedBonds, log: logged, today: '2026-12-26' }))
    expect(shape(on26.send)).toEqual([
      { recipientId: 'a', templateId: 'step-3', occurrence: 0 },
      { recipientId: 'b', templateId: 'step-3', occurrence: 0 },
    ])
    expect(shape(on26.skip).map((e) => e.templateId)).toEqual(['step-1', 'step-1'])
  })

  it('one email per recipient per day across two ended bonds: the more recent bond wins', () => {
    const endedBonds = [
      bond('old', 'a', 'b', '2026-02-25T06:00:00Z'),
      bond('new', 'a', 'c', '2026-03-01T06:00:00Z'),
    ]
    const today = '2026-03-02'
    const r = selectDue(input({ endedBonds, today }))
    expect(shape(r.send)).toEqual([
      { recipientId: 'a', templateId: 'step-1', occurrence: 0 },
      { recipientId: 'b', templateId: 'step-3', occurrence: 0 },
      { recipientId: 'c', templateId: 'step-1', occurrence: 0 },
    ])
    expect(r.send[0]).toMatchObject({ bondId: 'new', otherId: 'c' })
    // a's old-bond steps are untouched; only b (whose old bond won) gets a catch-up skip
    expect(shape(r.skip)).toEqual([{ recipientId: 'b', templateId: 'step-1', occurrence: 0 }])
  })
  it('re-run on the same day after the winner was logged sends nothing', () => {
    // Christmas beat a deferred step 1; once christmas is logged, step 1 must wait for tomorrow.
    const endedBonds = [bond('b1', 'a', 'x', '2026-12-24T06:00:00Z')]
    const today = '2026-12-25'
    const now = '2026-12-25T08:00:00Z'
    const first = selectDue(input({ endedBonds, today, now }))
    expect(shape(first.send).map((e) => e.templateId)).toEqual(['christmas', 'christmas'])
    const logged = ['a', 'x'].map((r) => log(r, 'b1', 'christmas', 'sent', '2026-12-25T05:00:00Z', 2026))
    expect(selectDue(input({ endedBonds, log: logged, today, now }))).toEqual({ send: [], skip: [] })

    // Two bonds: a was already emailed today by the winning bond, so the loser stays untouched.
    const two = [
      bond('old', 'a', 'b', '2026-02-25T06:00:00Z'),
      bond('new', 'a', 'c', '2026-03-01T06:00:00Z'),
    ]
    const loggedA = [log('a', 'new', 'step-1', 'sent', '2026-03-02T05:00:00Z')]
    const r = selectDue(input({ endedBonds: two, log: loggedA, today: '2026-03-02', now: '2026-03-02T08:00:00Z' }))
    expect(shape(r.send).map((e) => e.recipientId)).toEqual(['b', 'c'])
  })

  it('a failed send earlier today does not block a retry today', () => {
    const endedBonds = [bond('b1', 'a', 'b', ENDED)]
    const logged = [log('a', 'b1', 'step-1', 'failed', '2026-03-02T05:00:00Z')]
    const r = selectDue(input({ endedBonds, log: logged, today: '2026-03-02', now: '2026-03-02T08:00:00Z' }))
    expect(shape(r.send).map((e) => e.recipientId)).toEqual(['a', 'b'])
  })

  it('an email sent yesterday does not block today', () => {
    const endedBonds = [bond('b1', 'a', 'b', ENDED)]
    const logged = [log('a', 'b1', 'step-1', 'sent', '2026-03-02T05:00:00Z')]
    const r = selectDue(input({ endedBonds, log: logged, today: '2026-03-04', now: '2026-03-04T08:00:00Z' }))
    expect(shape(r.send)).toEqual([
      { recipientId: 'a', templateId: 'step-3', occurrence: 0 },
      { recipientId: 'b', templateId: 'step-3', occurrence: 0 },
    ])
  })

  it('a re-bonded pair that ended again on 25 December gets no Christmas from the older bond', () => {
    const endedBonds = [
      bond('june', 'a', 'b', '2026-06-01T06:00:00Z'),
      bond('dec', 'b', 'a', '2026-12-25T06:00:00Z'),
    ]
    expect(selectDue(input({ endedBonds, today: '2026-12-25' }))).toEqual({ send: [], skip: [] })
  })

  it('a step added below an already-sent step is skipped, never sent', () => {
    const endedBonds = [bond('b1', 'a', 'b', ENDED)]
    const templates = [step('step-0', 2), step('step-3', 3), step('step-7', 7)]
    const logged = [log('a', 'b1', 'step-3', 'sent'), log('b', 'b1', 'step-3', 'sent')]
    const r = selectDue(input({ endedBonds, templates, log: logged, today: '2026-03-05' }))
    expect(r.send).toEqual([])
    expect(shape(r.skip)).toEqual([
      { recipientId: 'a', templateId: 'step-0', occurrence: 0 },
      { recipientId: 'b', templateId: 'step-0', occurrence: 0 },
    ])
  })

  it('a stale sending earlier step is not sent after a later step was sent', () => {
    const endedBonds = [bond('b1', 'a', 'b', ENDED)]
    const logged = [
      log('a', 'b1', 'step-1', 'sending', '2026-03-02T00:00:00Z'),
      log('a', 'b1', 'step-3', 'sent', '2026-03-04T00:00:00Z'),
    ]
    const r = selectDue(input({ endedBonds, log: logged, today: '2026-03-05' }))
    expect(shape(r.send).filter((e) => e.recipientId === 'a')).toEqual([])
    expect(shape(r.skip).filter((e) => e.recipientId === 'a')).toEqual([
      { recipientId: 'a', templateId: 'step-1', occurrence: 0 },
    ])
  })
})
