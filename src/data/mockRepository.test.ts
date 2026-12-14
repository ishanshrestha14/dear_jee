import { describe, expect, it } from 'vitest'
import { createMockRepositories, MOCK_USER_ID, MOCK_PARTNER_ID } from './mockRepository'
import { describeRepositoryContract, type ContractFixture } from './contractTests'

function fixture(options: { unlinked?: boolean } = {}): ContractFixture {
  const repos = createMockRepositories(options)
  return {
    letters: repos.letters,
    profiles: repos.profiles,
    bonds: repos.bonds,
    userId: MOCK_USER_ID,
    partnerId: MOCK_PARTNER_ID,
    unlinked: async () => fixture({ unlinked: true }),
  }
}

describeRepositoryContract('mockRepository', async () => fixture())

// Outside the contract suite: the Supabase side needs a real HMAC token.
describe('mock email.unsubscribe', () => {
  it('email.unsubscribe accepts a non-empty token', async () => {
    const result = await createMockRepositories().email.unsubscribe('profile-1', 'token')
    expect(result.error).toBeNull()
    expect(result.data).toBe(true)
  })

  it('email.unsubscribe rejects an empty or whitespace token', async () => {
    const { email } = createMockRepositories()
    expect((await email.unsubscribe('profile-1', '')).error).not.toBeNull()
    expect((await email.unsubscribe('profile-1', '   ')).error).not.toBeNull()
    expect((await email.unsubscribe('  ', 'token')).error).not.toBeNull()
  })
})
