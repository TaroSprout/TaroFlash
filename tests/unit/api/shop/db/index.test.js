import { describe, test, expect, beforeEach, vi } from 'vite-plus/test'
import { ascendantListing, reprieveListing } from '@shared/shop'

const mocks = vi.hoisted(() => ({ rpc: vi.fn() }))

vi.mock('@/supabase-client', () => ({
  supabase: { rpc: mocks.rpc }
}))

vi.mock('@/utils/logger', () => ({ default: { error: vi.fn() } }))

import { buyItems } from '@/api/shop/db'
import logger from '@/utils/logger'

beforeEach(() => {
  logger.error.mockClear()
  mocks.rpc.mockReset()
})

describe('buyItems', () => {
  const purchases = [
    { key: reprieveListing.item.key, occasion: 'o1', cost: reprieveListing.cost },
    { key: ascendantListing.item.key, occasion: 'o2', cost: ascendantListing.cost }
  ]

  test('sends each purchase under its item key as p_purchases', async () => {
    mocks.rpc.mockResolvedValueOnce({ data: { balance: 3, owned: {} }, error: null })

    await buyItems(purchases)

    expect(mocks.rpc).toHaveBeenCalledWith('buy_items', {
      p_purchases: [
        { key: 'reprieve', occasion: 'o1', cost: reprieveListing.cost },
        { key: 'ascendant', occasion: 'o2', cost: ascendantListing.cost }
      ]
    })
  })

  test('leaves the purchases it was given untouched', async () => {
    mocks.rpc.mockResolvedValueOnce({ data: { balance: 3, owned: {} }, error: null })

    await buyItems(purchases)

    expect(purchases[0].key).toBe('reprieve')
  })

  test('resolves with the balance and the owned items', async () => {
    mocks.rpc.mockResolvedValueOnce({
      data: { balance: -4, owned: { reprieve: 1 } },
      error: null
    })

    await expect(buyItems(purchases)).resolves.toEqual({ balance: -4, owned: { reprieve: 1 } })
  })

  test('logs and throws when the RPC errors', async () => {
    mocks.rpc.mockResolvedValueOnce({ data: null, error: { message: 'refused' } })

    await expect(buyItems(purchases)).rejects.toThrow('buy_items failed: refused')
    expect(logger.error).toHaveBeenCalledWith('buy_items failed: refused')
  })

  test.each([[null], [7], [[]]])('rejects the malformed result %j', async (data) => {
    mocks.rpc.mockResolvedValueOnce({ data, error: null })

    await expect(buyItems(purchases)).rejects.toThrow('buy_items returned a malformed result')
  })

  test('rejects a malformed balance', async () => {
    mocks.rpc.mockResolvedValueOnce({ data: { balance: '3', owned: {} }, error: null })

    await expect(buyItems(purchases)).rejects.toThrow('buy_items returned a malformed balance')
  })

  test('rejects malformed owned items', async () => {
    mocks.rpc.mockResolvedValueOnce({ data: { balance: 3, owned: null }, error: null })

    await expect(buyItems(purchases)).rejects.toThrow('buy_items returned malformed owned items')
  })
})
