import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'

const { useMutationSpy, setLoadoutMock, cache } = vi.hoisted(() => ({
  useMutationSpy: vi.fn((cfg) => cfg),
  setLoadoutMock: vi.fn(),
  cache: { cancelQueries: vi.fn(), setQueryData: vi.fn(), invalidateQueries: vi.fn() }
}))

vi.mock('@pinia/colada', () => ({
  useMutation: useMutationSpy,
  useQuery: vi.fn(),
  useQueryCache: () => cache
}))

vi.mock('@/api/inventory/db', () => ({ setLoadout: setLoadoutMock, fetchLoadout: vi.fn() }))

import { useSetLoadoutMutation } from '@/api/inventory/mutations/set-loadout'

const batch = [{ keys: ['new_card'] }, { keys: ['new_card', 'long_held'] }]
const vars = { member_id: 'm1', keys: ['new_card', 'long_held'], batch }
const target = { loadout_key: ['loadout', 'm1'] }

const synced = vi.fn()

function config() {
  useSetLoadoutMutation(synced)
  return useMutationSpy.mock.calls.at(-1)[0]
}

beforeEach(() => {
  useMutationSpy.mockClear()
  setLoadoutMock.mockReset()
  cache.cancelQueries.mockClear()
  cache.setQueryData.mockClear()
  cache.invalidateQueries.mockClear()
  synced.mockClear()
})

describe('useSetLoadoutMutation', () => {
  test('mutation sends only the keys and resolves with the stored loadout', async () => {
    setLoadoutMock.mockResolvedValueOnce(['new_card'])

    await expect(config().mutation(vars)).resolves.toEqual(['new_card'])
    expect(setLoadoutMock).toHaveBeenCalledWith(['new_card', 'long_held'])
  })

  test('onMutate cancels the in-flight loadout refresh and returns its key', () => {
    expect(config().onMutate(vars)).toEqual(target)
    expect(cache.cancelQueries).toHaveBeenCalledWith({ key: ['loadout', 'm1'], exact: true })
  })

  test('onSuccess writes the stored loadout to the cache, then marks the batch synced', () => {
    config().onSuccess(['new_card'], vars, target)

    expect(cache.setQueryData).toHaveBeenCalledWith(['loadout', 'm1'], ['new_card'])
    expect(synced).toHaveBeenCalledWith(batch)
    expect(cache.setQueryData.mock.invocationCallOrder[0]).toBeLessThan(
      synced.mock.invocationCallOrder[0]
    )
  })

  test("onSettled invalidates the member's loadout", () => {
    config().onSettled(undefined, new Error('offline'), vars, target)

    expect(cache.invalidateQueries).toHaveBeenCalledWith({ key: ['loadout', 'm1'] })
  })
})
