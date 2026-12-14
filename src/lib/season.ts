/**
 * Whether the snowfall shows: all of December, in the reader's local time.
 * Date-gated so it switches itself off and nobody has to take it down.
 */
export function isSnowSeason(date: Date): boolean {
  return date.getMonth() === 11 // 0-based: 11 is December
}
