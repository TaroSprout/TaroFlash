import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'

const mocks = vi.hoisted(() => ({ rpc: vi.fn() }))

vi.mock('@/supabase-client', () => ({ supabase: { rpc: mocks.rpc } }))

vi.mock('@/utils/logger', () => ({ default: { error: vi.fn() } }))

import { sendChanges } from '@/api/changes'

const CHANGE_A = {
  change_id: '0b6f2a1e-7c1d-4f8e-9a3b-1d2e3f4a5b6c',
  write_name: 'card.rate',
  format: 1,
  args: { card_id: 7, rating: 3 }
}

const CHANGE_B = {
  change_id: '9c8d7e6f-5a4b-4c3d-8e2f-1a0b9c8d7e6f',
  write_name: 'card.delete',
  format: 1,
  args: null
}

beforeEach(() => {
  mocks.rpc.mockReset()
})

describe('sendChanges', () => {
  test('sends the batch verbatim and returns each stored seq', async () => {
    const stored = [
      { change_id: CHANGE_A.change_id, seq: 1 },
      { change_id: CHANGE_B.change_id, seq: 2 }
    ]
    mocks.rpc.mockResolvedValueOnce({ data: stored, error: null })

    await expect(sendChanges([CHANGE_A, CHANGE_B])).resolves.toEqual(stored)
    expect(mocks.rpc).toHaveBeenCalledWith('append_changes', { p_changes: [CHANGE_A, CHANGE_B] })
  })

  test('passes an empty batch through to the server', async () => {
    mocks.rpc.mockResolvedValueOnce({ data: [], error: null })

    await expect(sendChanges([])).resolves.toEqual([])
    expect(mocks.rpc).toHaveBeenCalledWith('append_changes', { p_changes: [] })
  })

  test.each([
    ['a missing seq', [{ change_id: CHANGE_A.change_id }]],
    ['a seq of 0', [{ change_id: CHANGE_A.change_id, seq: 0 }]],
    ['a non-array result', { change_id: CHANGE_A.change_id, seq: 1 }]
  ])('rejects %s', async (_, data) => {
    mocks.rpc.mockResolvedValueOnce({ data, error: null })

    await expect(sendChanges([CHANGE_A])).rejects.toThrow(
      'append_changes returned a malformed result'
    )
  })

  test('rejects with the function name when the RPC errors', async () => {
    mocks.rpc.mockResolvedValueOnce({ data: null, error: { message: 'down' } })

    await expect(sendChanges([CHANGE_A])).rejects.toThrow('append_changes failed: down')
  })
})
