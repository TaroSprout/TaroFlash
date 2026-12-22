import { describe, test, expect, beforeEach, vi } from 'vite-plus/test'

// ── Hoisted mocks ─────────────────────────────────────────────────────────────

const { rpcMock, loggerMock } = vi.hoisted(() => ({
  rpcMock: vi.fn(),
  loggerMock: { error: vi.fn(), info: vi.fn() }
}))

vi.mock('@/supabase-client', () => ({
  supabase: { rpc: rpcMock }
}))

vi.mock('@/utils/logger', () => ({ default: loggerMock }))

import { fetchSessionBootstrap } from '@/api/cards/db/session-bootstrap'

beforeEach(() => {
  rpcMock.mockReset()
  loggerMock.error.mockClear()
})

describe('fetchSessionBootstrap', () => {
  test('calls get_session_decks_and_cards with only p_deck_ids', async () => {
    rpcMock.mockResolvedValueOnce({ data: { decks: [], cards: [], top_up: [] }, error: null })

    await fetchSessionBootstrap(['1', '2', '3'])

    expect(rpcMock).toHaveBeenCalledWith('get_session_decks_and_cards', {
      p_deck_ids: ['1', '2', '3']
    })
  })

  test('returns the { decks, cards, top_up } shape from the RPC data', async () => {
    const decks = [{ id: 1, title: 'Deck' }]
    const cards = [{ id: 10, deck_id: 1 }]
    const top_up = [{ id: 11, deck_id: 1 }]
    rpcMock.mockResolvedValueOnce({ data: { decks, cards, top_up }, error: null })

    const result = await fetchSessionBootstrap([1])

    expect(result).toEqual({
      decks: [{ id: '1', title: 'Deck' }],
      cards: [{ id: '10', deck_id: '1' }],
      top_up: [{ id: '11', deck_id: '1' }]
    })
  })

  test('returns an empty { decks: [], cards: [], top_up: [] } shape when data is null', async () => {
    rpcMock.mockResolvedValueOnce({ data: null, error: null })

    const result = await fetchSessionBootstrap([1])

    expect(result).toEqual({ decks: [], cards: [], top_up: [] })
  })

  test('logs and throws when the RPC returns an error', async () => {
    rpcMock.mockResolvedValueOnce({ data: null, error: { message: 'boom' } })

    await expect(fetchSessionBootstrap([1])).rejects.toThrow('boom')
    expect(loggerMock.error).toHaveBeenCalledWith('boom')
  })

  test('passes an empty deck_ids array straight through to the RPC', async () => {
    rpcMock.mockResolvedValueOnce({ data: { decks: [], cards: [], top_up: [] }, error: null })

    await fetchSessionBootstrap([])

    expect(rpcMock).toHaveBeenCalledWith(
      'get_session_decks_and_cards',
      expect.objectContaining({ p_deck_ids: [] })
    )
  })
})
