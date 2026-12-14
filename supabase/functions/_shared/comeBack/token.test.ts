import { describe, it, expect } from 'vitest'
import { signUnsubscribe, verifyUnsubscribe } from './token.ts'

const SECRET = 'test-secret-one'

describe('unsubscribe tokens', () => {
  it('round-trips', async () => {
    const token = await signUnsubscribe('profile-1', SECRET)
    expect(await verifyUnsubscribe('profile-1', token, SECRET)).toBe(true)
  })

  it("rejects another profile's id with this token", async () => {
    const token = await signUnsubscribe('profile-1', SECRET)
    expect(await verifyUnsubscribe('profile-2', token, SECRET)).toBe(false)
  })

  it('rejects a truncated token', async () => {
    const token = await signUnsubscribe('profile-1', SECRET)
    expect(await verifyUnsubscribe('profile-1', token.slice(0, -1), SECRET)).toBe(false)
  })

  it('rejects the right token under a different secret', async () => {
    const token = await signUnsubscribe('profile-1', SECRET)
    expect(await verifyUnsubscribe('profile-1', token, 'other-secret')).toBe(false)
  })

  it('token is URL-safe', async () => {
    const token = await signUnsubscribe('profile-1', SECRET)
    expect(token).toMatch(/^[A-Za-z0-9_-]+$/)
  })
})
