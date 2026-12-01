import { describe, test, expect, beforeEach, vi } from 'vite-plus/test'
import { reprieve, ascendant } from '@shared/shop'

const mocks = vi.hoisted(() => ({ rpc: vi.fn() }))

vi.mock('@/supabase-client', () => ({
  supabase: { rpc: mocks.rpc }
}))

vi.mock('@/utils/logger', () => ({ default: { error: vi.fn() } }))

import { buyItems, fetchOwnedItems } from '@/api/shop/db'
import logger from '@/utils/logger'

beforeEach(() => {
  logger.error.mockClear()
  mocks.rpc.mockReset()
})

describe('fetchOwnedItems', () => {
  test('calls get_owned_items and strips the shop prefix from each key', async () => {
    mocks.rpc.mockResolvedValueOnce({
      data: { 'shop.reprieve': 2, 'shop.ascendant': 1 },
      error: null
    })

    await expect(fetchOwnedItems()).resolves.toEqual({ reprieve: 2, ascendant: 1 })
    expect(mocks.rpc).toHaveBeenCalledWith('get_owned_items')
  })

  test('resolves with nothing owned for an empty object', async () => {
    mocks.rpc.mockResolvedValueOnce({ data: {}, error: null })

    await expect(fetchOwnedItems()).resolves.toEqual({})
  })

  test.each([['shop.unknown'], ['reprieve'], ['study.pass_clip']])(
    'drops the unknown key %s',
    async (rule_key) => {
      mocks.rpc.mockResolvedValueOnce({ data: { [rule_key]: 3, 'shop.reprieve': 1 }, error: null })

      await expect(fetchOwnedItems()).resolves.toEqual({ reprieve: 1 })
    }
  )

  test('logs and throws when the RPC errors', async () => {
    mocks.rpc.mockResolvedValueOnce({ data: null, error: { message: 'down' } })

    await expect(fetchOwnedItems()).rejects.toThrow('down')
    expect(logger.error).toHaveBeenCalledWith('down')
  })

  test.each([[null], [[]], ['x']])('rejects the malformed owned items %j', async (data) => {
    mocks.rpc.mockResolvedValueOnce({ data, error: null })

    await expect(fetchOwnedItems()).rejects.toThrow(
      'get_owned_items returned malformed owned items'
    )
  })

  test.each([[-1], [1.5], ['2'], [null]])('rejects the malformed count %j', async (count) => {
    mocks.rpc.mockResolvedValueOnce({ data: { 'shop.reprieve': count }, error: null })

    await expect(fetchOwnedItems()).rejects.toThrow(
      'get_owned_items returned a malformed owned count'
    )
  })
})

describe('buyItems', () => {
  const purchases = [
    { key: reprieve.key, occasion: 'o1', cost: reprieve.cost },
    { key: ascendant.key, occasion: 'o2', cost: ascendant.cost }
  ]

  test('sends each purchase under its shop rule key as p_purchases', async () => {
    mocks.rpc.mockResolvedValueOnce({ data: { balance: 3, owned: {} }, error: null })

    await buyItems(purchases)

    expect(mocks.rpc).toHaveBeenCalledWith('buy_items', {
      p_purchases: [
        { key: 'shop.reprieve', occasion: 'o1', cost: reprieve.cost },
        { key: 'shop.ascendant', occasion: 'o2', cost: ascendant.cost }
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
      data: { balance: -4, owned: { 'shop.reprieve': 1 } },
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
