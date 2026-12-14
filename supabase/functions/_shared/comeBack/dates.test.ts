import { describe, it, expect } from 'vitest'
import { addDays, isValidDate, localDate } from './dates.ts'

describe('come-back dates', () => {
  it('takes the Nepal date, not the UTC date', () => {
    expect(localDate('2026-12-24T19:00:00Z', 'Asia/Kathmandu')).toBe('2026-12-25')
    expect(localDate('2026-12-24T18:00:00Z', 'Asia/Kathmandu')).toBe('2026-12-24')
  })
  it('adds days across a month and year boundary', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02')
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29')
  })
  it('rejects impossible dates', () => {
    expect(isValidDate('2026-02-30')).toBe(false)
    expect(isValidDate('2026-12-14')).toBe(true)
    expect(isValidDate('14-12-2026')).toBe(false)
  })
})
