import { describe, test, expect, beforeEach, vi } from 'vite-plus/test'

const mocks = vi.hoisted(() => ({ rpc: vi.fn() }))

vi.mock('@/supabase-client', () => ({
  supabase: { rpc: mocks.rpc }
}))

vi.mock('@/utils/logger', () => ({ default: { error: vi.fn() } }))

vi.mock('@shared/shop', () => ({ SHOP_LISTINGS: [] }))

import { fetchOwnedItems } from '@/api/inventory/db'
import logger from '@/utils/logger'

beforeEach(() => {
  logger.error.mockClear()
  mocks.rpc.mockReset()
})

describe('fetchOwnedItems', () => {
  test('calls get_owned_items and keys each count by its item key', async () => {
    mocks.rpc.mockResolvedValueOnce({
      data: { reprieve: 2, ascendant: 1 },
      error: null
    })

    await expect(fetchOwnedItems()).resolves.toEqual({ reprieve: 2, ascendant: 1 })
    expect(mocks.rpc).toHaveBeenCalledWith('get_owned_items')
  })

  test('resolves with nothing owned for an empty object', async () => {
    mocks.rpc.mockResolvedValueOnce({ data: {}, error: null })

    await expect(fetchOwnedItems()).resolves.toEqual({})
  })

  test.each([['unknown'], ['shop.reprieve'], ['study.session_score']])(
    'drops the unknown key %s',
    async (key) => {
      mocks.rpc.mockResolvedValueOnce({ data: { [key]: 3, reprieve: 1 }, error: null })

      await expect(fetchOwnedItems()).resolves.toEqual({ reprieve: 1 })
    }
  )

  test('keeps an item the shop no longer lists', async () => {
    mocks.rpc.mockResolvedValueOnce({ data: { reprieve: 4 }, error: null })

    await expect(fetchOwnedItems()).resolves.toEqual({ reprieve: 4 })
  })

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
    mocks.rpc.mockResolvedValueOnce({ data: { reprieve: count }, error: null })

    await expect(fetchOwnedItems()).rejects.toThrow(
      'get_owned_items returned a malformed owned count'
    )
  })
})
