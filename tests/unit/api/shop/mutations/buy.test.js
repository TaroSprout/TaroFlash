import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { reprieveListing } from '@shared/shop'

const { useMutationSpy, buyItemsMock, cache } = vi.hoisted(() => ({
  useMutationSpy: vi.fn((cfg) => cfg),
  buyItemsMock: vi.fn(),
  cache: { cancelQueries: vi.fn(), setQueryData: vi.fn() }
}))

vi.mock('@pinia/colada', () => ({
  useMutation: useMutationSpy,
  useQuery: vi.fn(),
  useQueryCache: () => cache
}))

vi.mock('@/api/shop/db', () => ({ buyItems: buyItemsMock }))

import { useBuyItemsMutation } from '@/api/shop/mutations/buy'

const purchases = [{ key: reprieveListing.item.key, occasion: 'o1', cost: reprieveListing.cost }]
const vars = { member_id: 'm1', purchases }
const targets = { balance_key: ['paperclip-balance', 'm1'], owned_key: ['owned-items', 'm1'] }

const synced = vi.fn()

function config() {
  useBuyItemsMutation(synced)
  return useMutationSpy.mock.calls.at(-1)[0]
}

beforeEach(() => {
  useMutationSpy.mockClear()
  buyItemsMock.mockReset()
  cache.cancelQueries.mockClear()
  cache.setQueryData.mockClear()
  synced.mockClear()
})

describe('useBuyItemsMutation', () => {
  test('mutation sends only the purchases and resolves with the server result', async () => {
    const result = { balance: 3, owned: { reprieve: 1 } }
    buyItemsMock.mockResolvedValueOnce(result)

    await expect(config().mutation(vars)).resolves.toBe(result)
    expect(buyItemsMock).toHaveBeenCalledWith(purchases)
  })

  test('onMutate cancels the in-flight balance and owned refreshes and returns their keys', () => {
    expect(config().onMutate(vars)).toEqual(targets)
    expect(cache.cancelQueries).toHaveBeenCalledWith({
      key: ['paperclip-balance', 'm1'],
      exact: true
    })
    expect(cache.cancelQueries).toHaveBeenCalledWith({ key: ['owned-items', 'm1'], exact: true })
  })

  test('onSuccess adopts the server balance and owned items, then marks the purchases synced', () => {
    config().onSuccess({ balance: 3, owned: { reprieve: 1 } }, vars, targets)

    expect(cache.setQueryData).toHaveBeenCalledWith(['paperclip-balance', 'm1'], 3)
    expect(cache.setQueryData).toHaveBeenCalledWith(['owned-items', 'm1'], { reprieve: 1 })
    expect(synced).toHaveBeenCalledWith(purchases)
  })
})
