import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'

const mocks = vi.hoisted(() => ({ rpc: vi.fn() }))

vi.mock('@/supabase-client', () => ({ supabase: { rpc: mocks.rpc } }))

vi.mock('@/utils/logger', () => ({ default: { error: vi.fn() } }))

import { pullChanges } from '@/api/changes'

function entry(overrides = {}) {
  return {
    seq: 1,
    change_id: '0b6f2a1e-7c1d-4f8e-9a3b-1d2e3f4a5b6c',
    write_name: 'card.rate',
    format: 1,
    args: { card_id: 7, rating: 3 },
    recorded_at: '2026-12-18T10:00:00+00:00',
    ...overrides
  }
}

function withoutArgs() {
  const { args: _, ...rest } = entry()

  return rest
}

beforeEach(() => {
  mocks.rpc.mockReset()
})

describe('pullChanges', () => {
  test('asks for the first page of a first sync from 0', async () => {
    mocks.rpc.mockResolvedValueOnce({ data: { entries: [], has_more: false }, error: null })

    await expect(pullChanges(0, 100)).resolves.toEqual({ entries: [], has_more: false })
    expect(mocks.rpc).toHaveBeenCalledWith('changes_since', { p_after: 0, p_limit: 100 })
  })

  test('returns entries with args exactly as the server sent them', async () => {
    const entries = [
      entry({ seq: 5, args: null }),
      entry({ seq: 6, args: { nested: { list: [1, 'two', null] }, note: 'héllo' } })
    ]
    mocks.rpc.mockResolvedValueOnce({ data: { entries, has_more: true }, error: null })

    const page = await pullChanges(4, 2)

    expect(page).toEqual({ entries, has_more: true })
    expect(page.entries[0].args).toBeNull()
    expect(page.entries[1].args).toEqual(entries[1].args)
    expect(mocks.rpc).toHaveBeenCalledWith('changes_since', { p_after: 4, p_limit: 2 })
  })

  test.each([
    ['an entry missing args', { entries: [withoutArgs()], has_more: false }],
    ['an entry with a seq of 0', { entries: [entry({ seq: 0 })], has_more: false }],
    ['an entry with a fractional format', { entries: [entry({ format: 1.5 })], has_more: false }],
    ['a missing has_more', { entries: [entry()] }],
    ['a non-object result', [entry()]]
  ])('rejects %s', async (_, data) => {
    mocks.rpc.mockResolvedValueOnce({ data, error: null })

    await expect(pullChanges(0, 10)).rejects.toThrow('changes_since returned a malformed result')
  })

  test('rejects with the function name when the RPC errors', async () => {
    mocks.rpc.mockResolvedValueOnce({ data: null, error: { message: 'down' } })

    await expect(pullChanges(0, 10)).rejects.toThrow('changes_since failed: down')
  })
})
