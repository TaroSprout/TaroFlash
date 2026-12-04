import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'

const { useMutationSpy, spendChargesMock, cache } = vi.hoisted(() => ({
  useMutationSpy: vi.fn((cfg) => cfg),
  spendChargesMock: vi.fn(),
  cache: { cancelQueries: vi.fn(), setQueryData: vi.fn(), invalidateQueries: vi.fn() }
}))

vi.mock('@pinia/colada', () => ({
  useMutation: useMutationSpy,
  useQuery: vi.fn(),
  useQueryCache: () => cache
}))

vi.mock('@/api/inventory/db', () => ({
  spendCharges: spendChargesMock,
  fetchOwnedItems: vi.fn(),
  fetchLoadout: vi.fn()
}))

import { useSpendChargesMutation } from '@/api/inventory/mutations/spend-charges'

const spends = [{ key: 'new_card', occasion: 'session:s1:spend' }]
const vars = { member_id: 'm1', spends }
const targets = { owned_key: ['owned-items', 'm1'], loadout_key: ['loadout', 'm1'] }

const synced = vi.fn()

function config() {
  useSpendChargesMutation(synced)
  return useMutationSpy.mock.calls.at(-1)[0]
}

beforeEach(() => {
  useMutationSpy.mockClear()
  spendChargesMock.mockReset()
  cache.cancelQueries.mockClear()
  cache.setQueryData.mockClear()
  cache.invalidateQueries.mockClear()
  synced.mockClear()
})

describe('useSpendChargesMutation', () => {
  test('mutation sends only the spends and resolves with the owned items', async () => {
    spendChargesMock.mockResolvedValueOnce({ long_held: 1 })

    await expect(config().mutation(vars)).resolves.toEqual({ long_held: 1 })
    expect(spendChargesMock).toHaveBeenCalledWith(spends)
  })

  test('onMutate cancels the in-flight owned and loadout refreshes and returns their keys', () => {
    expect(config().onMutate(vars)).toEqual(targets)
    expect(cache.cancelQueries).toHaveBeenCalledWith({ key: ['owned-items', 'm1'], exact: true })
    expect(cache.cancelQueries).toHaveBeenCalledWith({ key: ['loadout', 'm1'], exact: true })
  })

  test('onSuccess adopts the owned items from the server, then marks the spends synced', () => {
    config().onSuccess({ long_held: 1 }, vars, targets)

    expect(cache.setQueryData).toHaveBeenCalledWith(['owned-items', 'm1'], { long_held: 1 })
    expect(synced).toHaveBeenCalledWith(spends)
    expect(cache.setQueryData.mock.invocationCallOrder[0]).toBeLessThan(
      synced.mock.invocationCallOrder[0]
    )
  })

  test("onSettled invalidates the member's loadout, which the spend may have trimmed", () => {
    config().onSettled(undefined, new Error('offline'), vars, targets)

    expect(cache.invalidateQueries).toHaveBeenCalledWith({ key: ['loadout', 'm1'] })
  })
})
