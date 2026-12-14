import { describe, expect, it } from 'vitest'
import { isSnowSeason } from './season'

describe('isSnowSeason', () => {
  it.each([
    [new Date(2026, 11, 1, 0, 0), true],
    [new Date(2026, 11, 25, 12, 0), true],
    [new Date(2026, 11, 31, 23, 59), true],
    [new Date(2027, 0, 1, 0, 0), false],
    [new Date(2026, 10, 30, 23, 59), false],
    [new Date(2026, 6, 15, 12, 0), false],
  ])('%s → %s', (date, expected) => {
    expect(isSnowSeason(date)).toBe(expected)
  })
})
