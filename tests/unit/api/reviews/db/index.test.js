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

import { chooseMoon, fetchRun, recordRound, saveReview, resetDeckReviews } from '@/api/reviews/db'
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

function varsOf(card_id, card, log, play = null) {
  return { card_id, deck_id: 7, card, log, play, session_id: SESSION_ID }
}

const PLAY = {
  think_ms: 1234.6,
  answer_ms: 800.2,
  flip_backs: 2,
  help_used: false,
  swipe: { crossed_fail: true, velocity: 1.5, straightness: 0.8 }
}

// ── saveReview ────────────────────────────────────────────────────────────────

describe('saveReview', () => {
  test('calls save_review RPC with p_card_id and the card state fields', async () => {
    mocks.rpcMock.mockResolvedValue({ error: null })
    const card = makeCard()
    const log = makeLog()

    await saveReview(varsOf(42, card, log))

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

    await saveReview(varsOf(42, card, log))

    expect(mocks.rpcMock).toHaveBeenCalledWith(
      'save_review',
      expect.objectContaining({ p_card: expect.objectContaining({ learning_steps: 2 }) })
    )
  })

  test('falls back to null for p_last_review when the card has never been reviewed', async () => {
    mocks.rpcMock.mockResolvedValue({ error: null })
    const card = makeCard({ last_review: undefined })
    const log = makeLog()

    await saveReview(varsOf(42, card, log))

    expect(mocks.rpcMock).toHaveBeenCalledWith(
      'save_review',
      expect.objectContaining({ p_card: expect.objectContaining({ last_review: null }) })
    )
  })

  test('passes the review-log fields under p_log', async () => {
    mocks.rpcMock.mockResolvedValue({ error: null })
    const card = makeCard()
    const log = makeLog({ rating: 4, state: 2 })

    await saveReview(varsOf(42, card, log))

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

  test('passes the play signals under p_log, rounding the times to whole ms', async () => {
    mocks.rpcMock.mockResolvedValue({ error: null })

    await saveReview(varsOf(42, makeCard(), makeLog(), PLAY))

    expect(mocks.rpcMock.mock.calls[0][1].p_log).toEqual(
      expect.objectContaining({
        think_ms: 1235,
        answer_ms: 800,
        flip_backs: 2,
        swipe_crossed_fail: true,
        swipe_velocity: 1.5,
        swipe_straightness: 0.8,
        help_used: false
      })
    )
  })

  test('sends null swipe signals for an answer without a swipe', async () => {
    mocks.rpcMock.mockResolvedValue({ error: null })

    await saveReview(varsOf(42, makeCard(), makeLog(), { ...PLAY, answer_ms: null, swipe: null }))

    expect(mocks.rpcMock.mock.calls[0][1].p_log).toEqual(
      expect.objectContaining({
        answer_ms: null,
        swipe_crossed_fail: null,
        swipe_velocity: null,
        swipe_straightness: null,
        help_used: false
      })
    )
  })

  test('sends every play signal as null when the answer carries no play', async () => {
    mocks.rpcMock.mockResolvedValue({ error: null })

    await saveReview(varsOf(42, makeCard(), makeLog()))

    expect(mocks.rpcMock.mock.calls[0][1].p_log).toEqual(
      expect.objectContaining({
        think_ms: null,
        answer_ms: null,
        flip_backs: null,
        swipe_crossed_fail: null,
        swipe_velocity: null,
        swipe_straightness: null,
        help_used: null
      })
    )
  })

  test('resolves without throwing when the RPC succeeds', async () => {
    mocks.rpcMock.mockResolvedValue({ error: null })
    await expect(saveReview(varsOf(1, makeCard(), makeLog()))).resolves.toBeUndefined()
  })

  test('logs and throws when the RPC returns an error', async () => {
    mocks.rpcMock.mockResolvedValue({ error: { message: 'boom' } })
    await expect(saveReview(varsOf(1, makeCard(), makeLog()))).rejects.toThrow('boom')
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

describe('chooseMoon', () => {
  const choice = { session_id: 'sess-1', moon: 'eclipse' }

  test('saves the chosen moon against its session', async () => {
    mocks.rpcMock.mockResolvedValue({ error: null })

    await chooseMoon(choice)

    expect(mocks.rpcMock).toHaveBeenCalledExactlyOnceWith('choose_moon', {
      p_session_id: 'sess-1',
      p_moon: 'eclipse'
    })
  })

  test('rejects with the error message when the rpc fails', async () => {
    mocks.rpcMock.mockResolvedValue({ error: { message: 'denied' } })

    await expect(chooseMoon(choice)).rejects.toThrow('denied')
  })
})

describe('fetchRun', () => {
  const rounds = { data: [], error: null }
  const chain = {}
  const selectRun = vi.fn()

  beforeEach(() => {
    rounds.data = []
    rounds.error = null
    mocks.maybeSingleMock.mockReset()
    chain.not = vi.fn(() => chain)
    chain.order = vi.fn(() => chain)
    chain.limit = vi.fn(() => Promise.resolve(rounds))
    selectRun.mockReset().mockReturnValue({ maybeSingle: mocks.maybeSingleMock })
    mocks.fromMock.mockReset().mockImplementation((table) => {
      if (table === 'runs') return { select: selectRun }

      return { select: () => chain }
    })
  })

  function row(round_stage, round_score = 100, round_target = 90) {
    return { round_stage, round_score, round_target, round_cleared: true }
  }

  test('reads a run at its first stage with no finished rounds and no rounds fetch', async () => {
    mocks.maybeSingleMock.mockResolvedValue({ data: { stage: 1, tier: 0, moons: [] }, error: null })

    await expect(fetchRun()).resolves.toEqual({ stage: 1, tier: 0, moons: [], rounds: [] })
    expect(mocks.fromMock).toHaveBeenCalledOnce()
    expect(mocks.fromMock).toHaveBeenCalledWith('runs')
  })

  test('reads the moons the run holds, dropping a key it does not know', async () => {
    const moons = ['eclipse', 'half_moon', 'eclipse']
    mocks.maybeSingleMock.mockResolvedValue({ data: { stage: 1, tier: 0, moons }, error: null })

    const run = await fetchRun()

    expect(selectRun).toHaveBeenCalledWith('stage, tier, moons')
    expect(run.moons).toEqual(['eclipse', 'eclipse'])
  })

  test("reads the run's finished rounds, latest recorded first, capped at the rounds behind its stage", async () => {
    mocks.maybeSingleMock.mockResolvedValue({ data: { stage: 3, tier: 0, moons: [] }, error: null })
    rounds.data = [row(2, 250, 200), row(1, 120, 100)]

    await expect(fetchRun()).resolves.toEqual({
      stage: 3,
      tier: 0,
      moons: [],
      rounds: [
        { stage: 1, score: 120, target: 100 },
        { stage: 2, score: 250, target: 200 }
      ]
    })
    expect(mocks.fromMock).toHaveBeenCalledWith('study_sessions')
    expect(chain.not).toHaveBeenCalledWith('round_stage', 'is', null)
    expect(chain.order).toHaveBeenNthCalledWith(1, 'round_recorded_at', {
      ascending: false,
      nullsFirst: false
    })
    expect(chain.order).toHaveBeenNthCalledWith(2, 'created_at', { ascending: false })
    expect(chain.limit).toHaveBeenCalledWith(2)
  })

  test('cuts the rounds at the newest first-stage round', async () => {
    mocks.maybeSingleMock.mockResolvedValue({ data: { stage: 3, tier: 0, moons: [] }, error: null })
    rounds.data = [row(2), row(1), row(4), row(3)]

    const run = await fetchRun()

    expect(run.rounds.map((round) => round.stage)).toEqual([1, 2])
  })

  test('sorts the rounds by stage whatever order they were recorded in', async () => {
    mocks.maybeSingleMock.mockResolvedValue({ data: { stage: 4, tier: 1, moons: [] }, error: null })
    rounds.data = [row(2), row(3), row(1)]

    const run = await fetchRun()

    expect(run.rounds.map((round) => round.stage)).toEqual([1, 2, 3])
  })

  test('reads a member with no run as a fresh run', async () => {
    mocks.maybeSingleMock.mockResolvedValue({ data: null, error: null })

    await expect(fetchRun()).resolves.toEqual(FRESH_RUN)
  })

  test('rejects with the error message when the read fails', async () => {
    mocks.maybeSingleMock.mockResolvedValue({ data: null, error: { message: 'denied' } })

    await expect(fetchRun()).rejects.toThrow('denied')
  })

  test('rejects with the error message when the rounds read fails', async () => {
    mocks.maybeSingleMock.mockResolvedValue({ data: { stage: 2, tier: 0, moons: [] }, error: null })
    rounds.data = null
    rounds.error = { message: 'no rounds' }

    await expect(fetchRun()).rejects.toThrow('no rounds')
  })
})
