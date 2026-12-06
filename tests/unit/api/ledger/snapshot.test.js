import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { ref } from 'vue'

const { queries, cache } = vi.hoisted(() => ({
  queries: {},
  cache: { cancelQueries: vi.fn(), setQueryData: vi.fn(), invalidateQueries: vi.fn() }
}))

vi.mock('@pinia/colada', () => ({ useQueryCache: () => cache }))

vi.mock('@/api/rewards', () => ({
  paperclipBalanceKey: (member_id) => ['paperclip-balance', member_id],
  usePaperclipBalanceQuery: (...args) => queries.balance.use(...args)
}))

vi.mock('@/api/inventory', () => ({
  ownedItemsKey: (member_id) => ['owned-items', member_id],
  loadoutKey: (member_id) => ['loadout', member_id],
  useOwnedItemsQuery: (...args) => queries.owned.use(...args),
  useLoadoutQuery: (...args) => queries.loadout.use(...args)
}))

import { useLedgerSnapshot } from '@/api/ledger/queries/snapshot'

function fakeQuery() {
  const query = {
    data: ref(undefined),
    status: ref('pending'),
    refresh: vi.fn(async () => undefined),
    refetch: vi.fn(async () => undefined),
    use: vi.fn(() => query)
  }
  return query
}

function loaded() {
  queries.balance.data.value = 10
  queries.owned.data.value = { beginners_luck: 1 }
  queries.loadout.data.value = ['beginners_luck']
}

beforeEach(() => {
  queries.balance = fakeQuery()
  queries.owned = fakeQuery()
  queries.loadout = fakeQuery()
  cache.cancelQueries.mockClear()
  cache.setQueryData.mockClear()
  cache.invalidateQueries.mockClear()
})

describe('useLedgerSnapshot', () => {
  test('hands the member and pause predicate to all three queries', () => {
    const member_id = () => 'm1'
    const paused = () => false

    useLedgerSnapshot(member_id, paused)

    for (const query of Object.values(queries)) {
      expect(query.use).toHaveBeenCalledWith(member_id, paused)
    }
  })

  test('base carries each field as soon as its own query has data', () => {
    const { base } = useLedgerSnapshot('m1', false)

    expect(base.value).toEqual({ balance: undefined, owned: undefined, loadout: undefined })

    queries.balance.data.value = 10
    expect(base.value).toEqual({ balance: 10, owned: undefined, loadout: undefined })

    queries.owned.data.value = {}
    queries.loadout.data.value = []
    expect(base.value).toEqual({ balance: 10, owned: {}, loadout: [] })
  })

  test('statuses report each query', () => {
    const { statuses } = useLedgerSnapshot('m1', false)

    queries.owned.status.value = 'success'
    queries.loadout.status.value = 'error'

    expect(statuses.value).toEqual({ balance: 'pending', owned: 'success', loadout: 'error' })
  })

  test('refresh re-reads every query and settles even when one fails', async () => {
    const { refresh } = useLedgerSnapshot('m1', false)
    queries.loadout.refresh.mockRejectedValueOnce(new Error('down'))

    await expect(refresh()).resolves.toBeUndefined()
    for (const query of Object.values(queries)) expect(query.refresh).toHaveBeenCalledOnce()
  })

  test('refetch forces every query to read again', async () => {
    const { refetch } = useLedgerSnapshot('m1', false)

    await refetch()

    for (const query of Object.values(queries)) expect(query.refetch).toHaveBeenCalledOnce()
  })

  test('adopt cancels and writes each patched field for the member', () => {
    loaded()
    const { adopt } = useLedgerSnapshot('m1', false)

    adopt('m1', { balance: 3, owned: { redemption: 1 } })

    expect(cache.cancelQueries).toHaveBeenCalledWith({
      key: ['paperclip-balance', 'm1'],
      exact: true
    })
    expect(cache.cancelQueries).toHaveBeenCalledWith({ key: ['owned-items', 'm1'], exact: true })
    expect(cache.setQueryData).toHaveBeenCalledWith(['paperclip-balance', 'm1'], 3)
    expect(cache.setQueryData).toHaveBeenCalledWith(['owned-items', 'm1'], { redemption: 1 })
    expect(cache.setQueryData).toHaveBeenCalledTimes(2)
    expect(cache.invalidateQueries).not.toHaveBeenCalled()
  })

  test('adopting a spend writes owned and loadout, invalidates nothing', () => {
    const { adopt } = useLedgerSnapshot('m1', false)

    adopt('m1', { owned: { beginners_luck: 0 }, loadout: [] })

    expect(cache.setQueryData).toHaveBeenCalledWith(['owned-items', 'm1'], { beginners_luck: 0 })
    expect(cache.setQueryData).toHaveBeenCalledWith(['loadout', 'm1'], [])
    expect(cache.invalidateQueries).not.toHaveBeenCalled()
  })

  test('adopt skips a field the patch leaves undefined', () => {
    const { adopt } = useLedgerSnapshot('m1', false)

    adopt('m1', { balance: undefined, loadout: ['steady_hand'] })

    expect(cache.setQueryData).toHaveBeenCalledOnce()
    expect(cache.setQueryData).toHaveBeenCalledWith(['loadout', 'm1'], ['steady_hand'])
  })
})
