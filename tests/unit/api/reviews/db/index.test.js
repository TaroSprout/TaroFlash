import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'

// ── Hoisted mocks ─────────────────────────────────────────────────────────────

const mocks = vi.hoisted(() => ({
  rpcMock: vi.fn(),
  fromMock: vi.fn(),
  maybeSingleMock: vi.fn()
}))

vi.mock('@/supabase-client', () => ({
  supabase: {
    rpc: mocks.rpcMock,
    from: mocks.fromMock
  }
}))

vi.mock('@/utils/logger', () => ({ default: { error: vi.fn() } }))

import { fetchRun, recordRound, saveReview, resetDeckReviews } from '@/api/reviews/db'
import { FRESH_RUN } from '@/utils/run/defaults'

// ── Setup ─────────────────────────────────────────────────────────────────────

beforeEach(() => {
  mocks.rpcMock.mockReset()
})

// ── Helpers ───────────────────────────────────────────────────────────────────

function makeCard(overrides = {}) {
  return {
    due: '2026-07-08T00:00:00.000Z',
    stability: 2.5,
    difficulty: 5,
    elapsed_days: 1,
    scheduled_days: 3,
    reps: 4,
    lapses: 0,
    last_review: '2026-07-06T00:00:00.000Z',
    state: 2,
    learning_steps: 1,
    ...overrides
  }
}

const SESSION_ID = 'a1b2c3d4-0000-4000-8000-000000000000'

function makeLog(overrides = {}) {
  return {
    rating: 3,
    state: 1,
    due: '2026-07-08T00:00:00.000Z',
    stability: 2.5,
    difficulty: 5,
    scheduled_days: 3,
    review: '2026-07-07T00:00:00.000Z',
    ...overrides
  }
}

// ── saveReview ────────────────────────────────────────────────────────────────

describe('saveReview', () => {
  test('calls save_review RPC with p_card_id and the card state fields', async () => {
    mocks.rpcMock.mockResolvedValue({ error: null })
    const card = makeCard()
    const log = makeLog()

    await saveReview(42, card, log, SESSION_ID)

    expect(mocks.rpcMock).toHaveBeenCalledWith(
      'save_review',
      expect.objectContaining({
        p_card_id: 42,
        p_session_id: SESSION_ID,
        p_card: expect.objectContaining({
          due: card.due,
          stability: card.stability,
          difficulty: card.difficulty,
          elapsed_days: card.elapsed_days,
          scheduled_days: card.scheduled_days,
          reps: card.reps,
          lapses: card.lapses,
          state: card.state
        })
      })
    )
  })

  test('passes learning_steps under p_card sourced from card.learning_steps', async () => {
    // Persists ts-fsrs's learning_steps step-index so a card resuming mid
    // learning/relearning sequence doesn't silently restart at step 0.
    mocks.rpcMock.mockResolvedValue({ error: null })
    const card = makeCard({ learning_steps: 2 })
    const log = makeLog()

    await saveReview(42, card, log, SESSION_ID)

    expect(mocks.rpcMock).toHaveBeenCalledWith(
      'save_review',
      expect.objectContaining({ p_card: expect.objectContaining({ learning_steps: 2 }) })
    )
  })

  test('falls back to null for p_last_review when the card has never been reviewed', async () => {
    mocks.rpcMock.mockResolvedValue({ error: null })
    const card = makeCard({ last_review: undefined })
    const log = makeLog()

    await saveReview(42, card, log, SESSION_ID)

    expect(mocks.rpcMock).toHaveBeenCalledWith(
      'save_review',
      expect.objectContaining({ p_card: expect.objectContaining({ last_review: null }) })
    )
  })

  test('passes the review-log fields under p_log', async () => {
    mocks.rpcMock.mockResolvedValue({ error: null })
    const card = makeCard()
    const log = makeLog({ rating: 4, state: 2 })

    await saveReview(42, card, log, SESSION_ID)

    expect(mocks.rpcMock).toHaveBeenCalledWith(
      'save_review',
      expect.objectContaining({
        p_log: expect.objectContaining({
          rating: 4,
          state: 2,
          due: log.due,
          stability: log.stability,
          difficulty: log.difficulty,
          scheduled_days: log.scheduled_days,
          review: log.review
        })
      })
    )
  })

  test('resolves without throwing when the RPC succeeds', async () => {
    mocks.rpcMock.mockResolvedValue({ error: null })
    await expect(saveReview(1, makeCard(), makeLog(), SESSION_ID)).resolves.toBeUndefined()
  })

  test('logs and throws when the RPC returns an error', async () => {
    mocks.rpcMock.mockResolvedValue({ error: { message: 'boom' } })
    await expect(saveReview(1, makeCard(), makeLog(), SESSION_ID)).rejects.toThrow('boom')
  })
})

// ── resetDeckReviews ──────────────────────────────────────────────────────────

describe('resetDeckReviews', () => {
  test('calls reset_deck_reviews RPC with p_deck_id', async () => {
    mocks.rpcMock.mockResolvedValue({ error: null })
    await resetDeckReviews(7)
    expect(mocks.rpcMock).toHaveBeenCalledWith('reset_deck_reviews', { p_deck_id: 7 })
  })

  test('resolves without throwing when the RPC succeeds', async () => {
    mocks.rpcMock.mockResolvedValue({ error: null })
    await expect(resetDeckReviews(7)).resolves.toBeUndefined()
  })

  test('logs and throws when the RPC returns an error', async () => {
    mocks.rpcMock.mockResolvedValue({ error: { message: 'nope' } })
    await expect(resetDeckReviews(7)).rejects.toThrow('nope')
  })
})

describe('recordRound', () => {
  const round = { target: 12.5, score: 14.25, cleared: true }

  test('records the round against its session', async () => {
    mocks.rpcMock.mockResolvedValue({ error: null })

    await recordRound({ session_id: 'sess-1', round })

    expect(mocks.rpcMock).toHaveBeenCalledExactlyOnceWith('record_round', {
      p_session_id: 'sess-1',
      p_target: 12.5,
      p_score: 14.25,
      p_cleared: true
    })
  })

  test('rejects with the error message when the rpc fails', async () => {
    mocks.rpcMock.mockResolvedValue({ error: { message: 'denied' } })

    await expect(recordRound({ session_id: 'sess-1', round })).rejects.toThrow('denied')
  })
})

describe('fetchRun', () => {
  beforeEach(() => {
    mocks.maybeSingleMock.mockReset()
    mocks.fromMock.mockReset().mockReturnValue({
      select: () => ({ maybeSingle: mocks.maybeSingleMock })
    })
  })

  test("reads the member's run", async () => {
    mocks.maybeSingleMock.mockResolvedValue({ data: { stage: 4, tier: 1 }, error: null })

    await expect(fetchRun()).resolves.toEqual({ stage: 4, tier: 1 })
    expect(mocks.fromMock).toHaveBeenCalledWith('runs')
  })

  test('reads a member with no run as a fresh run', async () => {
    mocks.maybeSingleMock.mockResolvedValue({ data: null, error: null })

    await expect(fetchRun()).resolves.toEqual(FRESH_RUN)
  })

  test('rejects with the error message when the read fails', async () => {
    mocks.maybeSingleMock.mockResolvedValue({ data: null, error: { message: 'denied' } })

    await expect(fetchRun()).rejects.toThrow('denied')
  })
})
