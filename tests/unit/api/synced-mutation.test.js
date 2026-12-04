import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'

const { cache } = vi.hoisted(() => ({
  cache: { cancelQueries: vi.fn(), setQueryData: vi.fn(), invalidateQueries: vi.fn() }
}))

vi.mock('@pinia/colada', () => ({
  useMutation: (options) => options,
  useQueryCache: () => cache
}))

import { useSyncedMutation } from '@/api/synced-mutation'

const vars = { member_id: 'm1', entries: ['e1', 'e2'] }

const send = vi.fn()
const synced = vi.fn()

function syncedWith(extra = {}) {
  return useSyncedMutation(
    {
      send,
      targets: (member_id) => ({ a_key: ['a', member_id], b_key: ['b', member_id] }),
      adopt: (result, { a_key }) => [[a_key, result]],
      batch: ({ entries }) => entries,
      ...extra
    },
    synced
  )
}

beforeEach(() => {
  send.mockReset()
  synced.mockClear()
  cache.cancelQueries.mockClear()
  cache.setQueryData.mockClear()
  cache.invalidateQueries.mockClear()
})

describe('useSyncedMutation', () => {
  test('mutation is the send it is given', () => {
    expect(syncedWith().mutation).toBe(send)
  })

  test('onMutate cancels every target refresh and returns the targets', () => {
    expect(syncedWith().onMutate(vars)).toEqual({ a_key: ['a', 'm1'], b_key: ['b', 'm1'] })
    expect(cache.cancelQueries).toHaveBeenCalledWith({ key: ['a', 'm1'], exact: true })
    expect(cache.cancelQueries).toHaveBeenCalledWith({ key: ['b', 'm1'], exact: true })
  })

  test('onSuccess writes what it adopts, then marks the batch synced', () => {
    syncedWith().onSuccess('result', vars)

    expect(cache.setQueryData).toHaveBeenCalledExactlyOnceWith(['a', 'm1'], 'result')
    expect(synced).toHaveBeenCalledExactlyOnceWith(['e1', 'e2'])
    expect(cache.setQueryData.mock.invocationCallOrder[0]).toBeLessThan(
      synced.mock.invocationCallOrder[0]
    )
  })

  test('onSettled invalidates what it refreshes', () => {
    syncedWith({ refresh: ({ b_key }) => [b_key] }).onSettled(undefined, null, vars)

    expect(cache.invalidateQueries).toHaveBeenCalledExactlyOnceWith({ key: ['b', 'm1'] })
  })

  test('onSettled invalidates nothing without a refresh', () => {
    syncedWith().onSettled(undefined, null, vars)

    expect(cache.invalidateQueries).not.toHaveBeenCalled()
  })
})
