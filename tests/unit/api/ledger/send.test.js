import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'

const mocks = vi.hoisted(() => ({ rpc: vi.fn() }))

vi.mock('@/supabase-client', () => ({ supabase: { rpc: mocks.rpc } }))

vi.mock('@/utils/logger', () => ({ default: { error: vi.fn() } }))

import { sendLedgerRun } from '@/api/ledger'

beforeEach(() => {
  mocks.rpc.mockReset()
})

describe('sendLedgerRun', () => {
  test('sends awards and patches the balance', async () => {
    const awards = [{ key: 'study.score_ladder', occasion: 'session:s1', amount: 5 }]
    mocks.rpc.mockResolvedValueOnce({ data: 12, error: null })

    await expect(sendLedgerRun({ kind: 'award', awards })).resolves.toEqual({ balance: 12 })
    expect(mocks.rpc).toHaveBeenCalledWith('award_paperclips', { p_awards: awards })
  })

  test('sends purchases and patches the balance and owned items', async () => {
    const purchases = [{ key: 'redemption', occasion: 'u1', cost: 4 }]
    mocks.rpc.mockResolvedValueOnce({ data: { balance: 3, owned: { redemption: 1 } }, error: null })

    await expect(sendLedgerRun({ kind: 'buy', purchases })).resolves.toEqual({
      balance: 3,
      owned: { redemption: 1 }
    })
    expect(mocks.rpc).toHaveBeenCalledWith('buy_items', { p_purchases: purchases })
  })

  test('sends spends and patches the owned items and loadout', async () => {
    const spends = [{ key: 'beginners_luck', occasion: 'session:s1:spend' }]
    mocks.rpc.mockResolvedValueOnce({
      data: { owned: { steady_hand: 1 }, loadout: ['steady_hand'] },
      error: null
    })

    await expect(sendLedgerRun({ kind: 'spend', spends })).resolves.toEqual({
      owned: { steady_hand: 1 },
      loadout: ['steady_hand']
    })
    expect(mocks.rpc).toHaveBeenCalledWith('spend_charges', { p_spends: spends })
  })

  test('sends grants and patches the owned items', async () => {
    const grants = [{ key: 'grit', occasion: 'session:s1:loot:0' }]
    mocks.rpc.mockResolvedValueOnce({ data: { grit: 2 }, error: null })

    await expect(sendLedgerRun({ kind: 'grant', grants })).resolves.toEqual({ owned: { grit: 2 } })
    expect(mocks.rpc).toHaveBeenCalledWith('grant_items', { p_grants: grants })
  })

  test('sends the loadout and patches it', async () => {
    mocks.rpc.mockResolvedValueOnce({ data: ['steady_hand'], error: null })

    await expect(sendLedgerRun({ kind: 'equip', keys: ['steady_hand'] })).resolves.toEqual({
      loadout: ['steady_hand']
    })
    expect(mocks.rpc).toHaveBeenCalledWith('set_loadout', { p_keys: ['steady_hand'] })
  })

  test('rejects when the RPC errors', async () => {
    mocks.rpc.mockResolvedValueOnce({ data: null, error: { message: 'down' } })

    await expect(sendLedgerRun({ kind: 'equip', keys: [] })).rejects.toThrow('down')
  })

  test('rejects a malformed purchase result', async () => {
    mocks.rpc.mockResolvedValueOnce({ data: 3, error: null })

    await expect(sendLedgerRun({ kind: 'buy', purchases: [] })).rejects.toThrow(
      'buy_items returned a malformed result'
    )
  })

  test('rejects a malformed spend result', async () => {
    mocks.rpc.mockResolvedValueOnce({ data: ['steady_hand'], error: null })

    await expect(sendLedgerRun({ kind: 'spend', spends: [] })).rejects.toThrow(
      'spend_charges returned a malformed result'
    )
  })
})
