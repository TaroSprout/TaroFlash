import { describe, test, expect, beforeEach, vi } from 'vite-plus/test'

const mocks = vi.hoisted(() => ({ rpc: vi.fn(), from: vi.fn(), maybeSingle: vi.fn() }))

vi.mock('@/supabase-client', () => ({
  supabase: { rpc: mocks.rpc, from: mocks.from }
}))

vi.mock('@/utils/logger', () => ({ default: { error: vi.fn() } }))

vi.mock('@shared/shop', () => ({ SHOP_LISTINGS: [] }))

import {
  fetchLoadout,
  fetchOwnedItems,
  parseLoadout,
  setLoadout,
  spendCharges
} from '@/api/inventory/db'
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

describe('parseLoadout', () => {
  test('keeps the power-up keys in order', () => {
    expect(parseLoadout(['long_held', 'new_card'], 'src')).toEqual(['long_held', 'new_card'])
  })

  test('drops unknown keys and non-string entries', () => {
    expect(parseLoadout(['reprieve', 'new_card', 1, null], 'src')).toEqual(['new_card'])
  })

  test('drops a duplicate key', () => {
    expect(parseLoadout(['new_card', 'new_card', 'long_held'], 'src')).toEqual([
      'new_card',
      'long_held'
    ])
  })

  test.each([[null], [{}], ['new_card']])('throws on the non-array %j', (data) => {
    expect(() => parseLoadout(data, 'src')).toThrow('src returned a malformed loadout')
  })
})

describe('fetchLoadout', () => {
  test('reads the keys from the member loadout row', async () => {
    mocks.maybeSingle.mockResolvedValueOnce({ data: { keys: ['new_card'] }, error: null })

    await expect(fetchLoadout()).resolves.toEqual(['new_card'])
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

describe('setLoadout', () => {
  test('sends the keys to set_loadout and resolves with the stored loadout', async () => {
    mocks.rpc.mockResolvedValueOnce({ data: ['new_card'], error: null })

    await expect(setLoadout(['new_card', 'long_held'])).resolves.toEqual(['new_card'])
    expect(mocks.rpc).toHaveBeenCalledWith('set_loadout', { p_keys: ['new_card', 'long_held'] })
  })

  test('logs and throws when the RPC errors', async () => {
    mocks.rpc.mockResolvedValueOnce({ data: null, error: { message: 'down' } })

    await expect(setLoadout([])).rejects.toThrow('set_loadout failed: down')
  })
})

describe('spendCharges', () => {
  const spends = [{ key: 'new_card', occasion: 'session:s1:spend' }]

  test('sends the spends to spend_charges and resolves with the owned items', async () => {
    mocks.rpc.mockResolvedValueOnce({ data: { long_held: 1 }, error: null })

    await expect(spendCharges(spends)).resolves.toEqual({ long_held: 1 })
    expect(mocks.rpc).toHaveBeenCalledWith('spend_charges', { p_spends: spends })
  })

  test('throws when the owned items are malformed', async () => {
    mocks.rpc.mockResolvedValueOnce({ data: [], error: null })

    await expect(spendCharges(spends)).rejects.toThrow(
      'spend_charges returned malformed owned items'
    )
  })

  test('logs and throws when the RPC errors', async () => {
    mocks.rpc.mockResolvedValueOnce({ data: null, error: { message: 'down' } })

    await expect(spendCharges(spends)).rejects.toThrow('spend_charges failed: down')
    expect(logger.error).toHaveBeenCalledWith('spend_charges failed: down')
  })
})
