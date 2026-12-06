import { describe, test, expect, beforeEach, vi } from 'vite-plus/test'

const mocks = vi.hoisted(() => ({ rpc: vi.fn(), from: vi.fn(), maybeSingle: vi.fn() }))

vi.mock('@/supabase-client', () => ({
  supabase: { rpc: mocks.rpc, from: mocks.from }
}))

vi.mock('@/utils/logger', () => ({ default: { error: vi.fn() } }))

vi.mock('@shared/shop', () => ({ SHOP_LISTINGS: [] }))

import { fetchLoadout, fetchOwnedItems, parseLoadout } from '@/api/inventory/db'
import logger from '@/utils/logger'

beforeEach(() => {
  logger.error.mockClear()
  mocks.rpc.mockReset()
  mocks.maybeSingle.mockReset()
  mocks.from.mockReset().mockReturnValue({
    select: vi.fn(() => ({ maybeSingle: mocks.maybeSingle }))
  })
})

describe('fetchOwnedItems', () => {
  test('calls get_owned_items and keys each count by its item key', async () => {
    mocks.rpc.mockResolvedValueOnce({
      data: { redemption: 2, hot_hand: 1 },
      error: null
    })

    await expect(fetchOwnedItems()).resolves.toEqual({ redemption: 2, hot_hand: 1 })
    expect(mocks.rpc).toHaveBeenCalledWith('get_owned_items')
  })

  test('resolves with nothing owned for an empty object', async () => {
    mocks.rpc.mockResolvedValueOnce({ data: {}, error: null })

    await expect(fetchOwnedItems()).resolves.toEqual({})
  })

  test.each([['unknown'], ['shop.redemption'], ['study.session_score']])(
    'drops the unknown key %s',
    async (key) => {
      mocks.rpc.mockResolvedValueOnce({ data: { [key]: 3, redemption: 1 }, error: null })

      await expect(fetchOwnedItems()).resolves.toEqual({ redemption: 1 })
    }
  )

  test('keeps an item the shop no longer lists', async () => {
    mocks.rpc.mockResolvedValueOnce({ data: { redemption: 4 }, error: null })

    await expect(fetchOwnedItems()).resolves.toEqual({ redemption: 4 })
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
    mocks.rpc.mockResolvedValueOnce({ data: { redemption: count }, error: null })

    await expect(fetchOwnedItems()).rejects.toThrow(
      'get_owned_items returned a malformed owned count'
    )
  })
})

describe('parseLoadout', () => {
  test('keeps the power-up keys in order', () => {
    expect(parseLoadout(['steady_hand', 'beginners_luck'], 'src')).toEqual([
      'steady_hand',
      'beginners_luck'
    ])
  })

  test('drops unknown keys and non-string entries', () => {
    expect(parseLoadout(['redemption', 'beginners_luck', 1, null], 'src')).toEqual([
      'beginners_luck'
    ])
  })

  test('drops a hand power-up key', () => {
    expect(parseLoadout(['draw_again', 'beginners_luck'], 'src')).toEqual(['beginners_luck'])
  })

  test('drops a duplicate key', () => {
    expect(parseLoadout(['beginners_luck', 'beginners_luck', 'steady_hand'], 'src')).toEqual([
      'beginners_luck',
      'steady_hand'
    ])
  })

  test.each([[null], [{}], ['beginners_luck']])('throws on the non-array %j', (data) => {
    expect(() => parseLoadout(data, 'src')).toThrow('src returned a malformed loadout')
  })
})

describe('fetchLoadout', () => {
  test('reads the keys from the member loadout row', async () => {
    mocks.maybeSingle.mockResolvedValueOnce({ data: { keys: ['beginners_luck'] }, error: null })

    await expect(fetchLoadout()).resolves.toEqual(['beginners_luck'])
    expect(mocks.from).toHaveBeenCalledWith('loadouts')
  })

  test('resolves with an empty loadout when there is no row', async () => {
    mocks.maybeSingle.mockResolvedValueOnce({ data: null, error: null })

    await expect(fetchLoadout()).resolves.toEqual([])
  })

  test('logs and throws when the read errors', async () => {
    mocks.maybeSingle.mockResolvedValueOnce({ data: null, error: { message: 'down' } })

    await expect(fetchLoadout()).rejects.toThrow('down')
    expect(logger.error).toHaveBeenCalledWith('down')
  })
})
