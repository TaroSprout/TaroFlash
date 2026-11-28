import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { FSRS, Rating, createEmptyCard, generatorParameters } from 'ts-fsrs'
import { useSessionEngine } from '@/views/study-session/composables/session-engine'
import { snapshotOf } from '@/views/study-session/session-snapshot'
import { card } from '../../../fixtures/card'

// ── Hoisted mocks ─────────────────────────────────────────────────────────────

// The engine drives the background save through the review-saver seam, which
// returns a terminal 'saved' | 'failed' outcome. Its own retry/online/idempotency
// behaviour is covered in review-saver.test.js; here we control the outcome.
const { saveMock } = vi.hoisted(() => ({
  saveMock: vi.fn().mockResolvedValue('saved')
}))

const { mockNotice } = vi.hoisted(() => ({
  mockNotice: { error: vi.fn(), success: vi.fn(), warn: vi.fn() }
}))

const { mockEmitSfx } = vi.hoisted(() => ({ mockEmitSfx: vi.fn() }))

const { mockFlushDeckReviews, mockCloseSessionMutate } = vi.hoisted(() => ({
  mockFlushDeckReviews: vi.fn(),
  mockCloseSessionMutate: vi.fn()
}))

vi.mock('@/views/study-session/composables/review-saver', () => ({
  useReviewSaver: () => ({ save: saveMock })
}))

vi.mock('@/stores/notice-store', () => ({
  useNoticeStore: () => mockNotice
}))

vi.mock('@/api/reviews', () => ({
  useFlushDeckReviews: () => mockFlushDeckReviews,
  useCloseStudySessionMutation: () => ({ mutate: mockCloseSessionMutate })
}))

/** Drains the microtask queue so background-save reconciliation settles. */
const flush = () => new Promise((resolve) => setTimeout(resolve))

vi.mock('@/sfx/bus', () => ({
  emitSfx: mockEmitSfx,
  emitHoverSfx: vi.fn()
}))

vi.mock('vue-i18n', () => ({
  useI18n: () => ({ t: (key) => key })
}))

// ── Helpers ───────────────────────────────────────────────────────────────────

// Two distinctly-tuned FSRS schedulers, keyed by deck id — deck 1 barely
// extends intervals (low retention target), deck 2 extends them aggressively
// (high retention target + long learning steps), so a scheduling assertion can
// tell which deck's scheduler actually ran.
const FSRS_BY_DECK = {
  1: new FSRS(
    generatorParameters({ request_retention: 0.7, learning_steps: ['1m'], enable_fuzz: false })
  ),
  2: new FSRS(
    generatorParameters({ request_retention: 0.97, learning_steps: ['1d'], enable_fuzz: false })
  )
}

// deck 1 opens on 'front', deck 2 opens on 'back' — used by the per-deck flip
// tests. Tests that need a 'random' deck pass their own startingSideFor override.
const STARTING_SIDE_BY_DECK = { 1: 'front', 2: 'back' }

const SESSION_ID = 'a1b2c3d4-0000-4000-8000-000000000000'

const IDENTITY = { session_id: SESSION_ID, deck_ids: [1, 2] }

function makeEngine(overrides = {}) {
  const onChange = vi.fn()
  const award = vi.fn()
  const real = useSessionEngine({
    schedulerFor: (deck_id) => FSRS_BY_DECK[deck_id] ?? FSRS_BY_DECK[1],
    startingSideFor: (deck_id) => STARTING_SIDE_BY_DECK[deck_id] ?? 'front',
    orderCards: (cards) => cards,
    onChange,
    award,
    ...overrides
  })
  const engine = {
    ...real,
    setCards: (cards) => real.setCards(cards, IDENTITY),
    restoreCards: (cards, persisted) => real.restoreCards(cards, { ...IDENTITY, ...persisted })
  }
  return { engine, onChange, award }
}

function makeCard(overrides = {}) {
  return card.one({ overrides: { review: null, ...overrides } })
}

/**
 * A card with an established review history (non-zero stability/difficulty),
 * so FSRS.next's interval is sensitive to request_retention differences —
 * a brand-new card's first Good interval is dominated by learning_steps and
 * doesn't diverge as clearly between two schedulers.
 */
function makeReviewedCard(overrides = {}) {
  return card.one({
    overrides: {
      review: {
        due: new Date(Date.now() - 1000).toISOString(),
        reps: 4,
        scheduled_days: 5,
        lapses: 0,
        stability: 8,
        difficulty: 5,
        state: 2,
        last_review: new Date(Date.now() - 5 * 86400000).toISOString()
      },
      ...overrides
    }
  })
}

beforeEach(() => {
  saveMock.mockReset().mockResolvedValue('saved')
  mockNotice.error.mockReset()
  mockEmitSfx.mockClear()
  mockFlushDeckReviews.mockClear()
  mockCloseSessionMutate.mockClear()
})

// ── Single state machine ───────────────────────────────────────

describe('state machine', () => {
  test('is_cover is true in the initial loading state, before setCards', () => {
    const { engine } = makeEngine()
    expect(engine.state.value).toBe('loading')
    expect(engine.is_cover.value).toBe(true)
  })

  test('setCards with unreviewed cards lands on "cover", is_cover stays true', () => {
    const { engine } = makeEngine()
    engine.setCards([makeCard({ deck_id: 1 })])

    expect(engine.state.value).toBe('cover')
    expect(engine.is_cover.value).toBe(true)
  })

  test('setCards([]) lands directly on "summary"', () => {
    const { engine } = makeEngine()
    engine.setCards([])

    expect(engine.state.value).toBe('summary')
    expect(engine.is_cover.value).toBe(false)
  })

  test('startSession transitions cover -> studying, is_cover becomes false', () => {
    const { engine } = makeEngine()
    engine.setCards([makeCard({ deck_id: 1 })])

    engine.startSession()

    expect(engine.state.value).toBe('studying')
    expect(engine.is_cover.value).toBe(false)
  })

  test('startSession fires the session.intro cue by default', () => {
    const { engine } = makeEngine()
    engine.setCards([makeCard({ deck_id: 1 })])

    engine.startSession()

    expect(mockEmitSfx).toHaveBeenCalledWith('session.intro')
  })

  test('startSession({ silent: true }) skips the session.intro cue', () => {
    const { engine } = makeEngine()
    engine.setCards([makeCard({ deck_id: 1 })])

    engine.startSession({ silent: true })

    expect(mockEmitSfx).not.toHaveBeenCalledWith('session.intro')
  })

  test('reviewing the last card transitions studying -> summary once the save settles', async () => {
    const { engine } = makeEngine()
    engine.setCards([makeCard({ deck_id: 1 })])
    engine.startSession()

    await engine.reviewCard(Rating.Good)
    await flush()

    expect(engine.state.value).toBe('summary')
  })

  test.each([
    ['Again', Rating.Again, false],
    ['Hard', Rating.Hard, true],
    ['Good', Rating.Good, true],
    ['Easy', Rating.Easy, true]
  ])('records the %s grade as the result rating', async (_name, grade, passed) => {
    const { engine } = makeEngine()
    engine.setCards([makeCard({ deck_id: 1 })])
    engine.startSession()

    await engine.reviewCard(grade)
    await flush()

    expect(engine.results.value).toHaveLength(1)
    expect(engine.results.value[0].rating).toBe(grade)
    expect(engine.results.value[0].passed).toBe(passed)
  })

  test('restoreCards with completed:true lands on "summary"', () => {
    const { engine } = makeEngine()
    const c1 = makeCard({ deck_id: 1 })

    engine.restoreCards([c1], { card_ids: [c1.id], results: [], completed: true })

    expect(engine.state.value).toBe('summary')
  })

  test('restoreCards with no unreviewed cards remaining lands on "summary" even when completed:false', () => {
    const { engine } = makeEngine()
    const persisted = {
      card_ids: [1],
      results: [
        {
          card_id: 1,
          front_text: 'front',
          is_new: true,
          before_interval: 0,
          after_interval: 1,
          lapses: 0,
          passed: true
        }
      ],
      completed: false
    }

    engine.restoreCards([], persisted)

    expect(engine.state.value).toBe('summary')
  })

  test('restoreCards mid-session (completed:false, unreviewed remainder) lands on "cover"', () => {
    const { engine } = makeEngine()
    const c1 = makeCard({ deck_id: 1 })

    engine.restoreCards([c1], { card_ids: [c1.id], results: [], completed: false })

    expect(engine.state.value).toBe('cover')
    expect(engine.is_cover.value).toBe(true)
  })
})

// ── Per-deck scheduling ────────────────────────────────────────

describe('per-deck scheduling', () => {
  test('reviewCard uses the active card own deck scheduler — deck 1 vs deck 2 produce different schedules', () => {
    const { engine: engine_a } = makeEngine()
    const card_deck_1 = makeReviewedCard({ id: 101, deck_id: 1 })
    engine_a.setCards([card_deck_1])
    engine_a.startSession()
    engine_a.reviewCard(Rating.Good)
    const result_deck_1 = engine_a.results.value[0]

    const { engine: engine_b } = makeEngine()
    const card_deck_2 = makeReviewedCard({ id: 102, deck_id: 2 })
    engine_b.setCards([card_deck_2])
    engine_b.startSession()
    engine_b.reviewCard(Rating.Good)
    const result_deck_2 = engine_b.results.value[0]

    // deck 1's scheduler (lower retention target) schedules a longer interval
    // than deck 2's (higher retention target needs more frequent review).
    expect(result_deck_1.after_interval).toBeGreaterThan(result_deck_2.after_interval)
  })

  test('a merged queue schedules each card against its own deck, never the first card deck', () => {
    const { engine } = makeEngine()
    const c1 = makeReviewedCard({ id: 201, deck_id: 1 })
    const c2 = makeReviewedCard({ id: 202, deck_id: 2 })
    engine.setCards([c1, c2])
    engine.startSession()

    engine.reviewCard(Rating.Good) // reviews c1 (deck 1)
    engine.reviewCard(Rating.Good) // reviews c2 (deck 2)

    const [result_c1, result_c2] = engine.results.value
    expect(result_c1.deck_id).toBe(1)
    expect(result_c2.deck_id).toBe(2)
    // If deck 2's card were scheduled by deck 1's scheduler, this would fail —
    // the two decks' schedulers are deliberately tuned to diverge (deck 1's
    // lower retention target schedules the longer interval).
    expect(result_c1.after_interval).toBeGreaterThan(result_c2.after_interval)
  })

  test('active_card_preview uses the active card own deck scheduler', () => {
    const { engine } = makeEngine()
    const c2 = makeCard({ id: 301, deck_id: 2 })
    engine.setCards([c2])

    const preview = engine.active_card_preview.value
    const expected = FSRS_BY_DECK[2].repeat(createEmptyCard(new Date()), new Date())

    expect(preview[Rating.Good].card.scheduled_days).toBe(expected[Rating.Good].card.scheduled_days)
  })

  test('active_card_preview is undefined when there is no active card', () => {
    const { engine } = makeEngine()
    expect(engine.active_card_preview.value).toBeUndefined()
  })
})

// ── Per-card flip ──────────────────────────────────────────────

describe('per-card flip', () => {
  test('active_starting_side / current_card_side follow the active card own deck starting_side on startSession', () => {
    const { engine } = makeEngine()
    const deck_a_card = makeCard({ id: 401, deck_id: 1 }) // starting_side: 'front'

    engine.setCards([deck_a_card])
    engine.startSession()

    expect(engine.current_card_side.value).toBe('front')
  })

  test('starting side resets to "back" for a deck B card (starting_side: "back")', () => {
    const { engine } = makeEngine()
    const deck_b_card = makeCard({ id: 402, deck_id: 2 }) // starting_side: 'back'

    engine.setCards([deck_b_card])
    engine.startSession()

    expect(engine.current_card_side.value).toBe('back')
  })

  test('advancing between decks resets the side per-card as each becomes active', () => {
    const { engine } = makeEngine()
    const deck_a_card = makeCard({ id: 403, deck_id: 1 }) // front
    const deck_b_card = makeCard({ id: 404, deck_id: 2 }) // back
    engine.setCards([deck_a_card, deck_b_card])
    engine.startSession()
    expect(engine.current_card_side.value).toBe('front')

    engine.flipCurrentCard() // flip deck-A card away from its start
    expect(engine.current_card_side.value).toBe('back')

    engine.reviewCard(Rating.Good) // advances into the deck-B card

    expect(engine.active_card.value?.id).toBe(deck_b_card.id)
    expect(engine.current_card_side.value).toBe('back')
  })

  test('is_starting_side is relative to a "back" starting side, not hardcoded to "front"', () => {
    const { engine } = makeEngine()
    const deck_b_card = makeCard({ id: 405, deck_id: 2 }) // starting_side: 'back'
    engine.setCards([deck_b_card])
    engine.startSession()

    expect(engine.current_card_side.value).toBe('back')
    expect(engine.is_starting_side.value).toBe(true)

    engine.flipCurrentCard()

    expect(engine.current_card_side.value).toBe('front')
    expect(engine.is_starting_side.value).toBe(false)
  })

  test('flipCurrentCard sfx is relative to a "back" starting side', () => {
    const { engine } = makeEngine()
    engine.setCards([makeCard({ id: 406, deck_id: 2 })]) // starting_side: 'back'
    engine.startSession()

    mockEmitSfx.mockClear()
    engine.flipCurrentCard() // fired while still on the starting side ('back')
    expect(mockEmitSfx).toHaveBeenCalledWith('card.flip-away')

    mockEmitSfx.mockClear()
    engine.flipCurrentCard() // fired while off the starting side ('front')
    expect(mockEmitSfx).toHaveBeenCalledWith('card.flip-back')
  })
})

// ── startingSideForCard: random rolled once per card ───────────

describe('startingSideForCard — random rolled once per card', () => {
  test('a "random" deck rolls once and memoizes: repeated reads for the same card stay stable', () => {
    const random_spy = vi.spyOn(Math, 'random').mockReturnValue(0.9) // -> 'back'
    const { engine } = makeEngine({ startingSideFor: () => 'random' })
    const c1 = makeCard({ id: 1101, deck_id: 1 })
    engine.setCards([c1])

    const first = engine.startingSideForCard(c1)
    random_spy.mockReturnValue(0.1) // would flip to 'front' if re-rolled
    const second = engine.startingSideForCard(c1)
    const third = engine.startingSideForCard(c1)

    expect(first).toBe('back')
    expect(second).toBe('back')
    expect(third).toBe('back')
    random_spy.mockRestore()
  })

  test('active_starting_side reads the same memoized roll across many reads', () => {
    const random_spy = vi.spyOn(Math, 'random').mockReturnValue(0.1) // -> 'front'
    const { engine } = makeEngine({ startingSideFor: () => 'random' })
    const c1 = makeCard({ id: 1102, deck_id: 1 })
    engine.setCards([c1])
    engine.startSession()

    const reads = [
      engine.current_card_side.value,
      engine.startingSideForCard(engine.active_card.value),
      engine.startingSideForCard(engine.active_card.value)
    ]

    expect(reads).toEqual(['front', 'front', 'front'])
    random_spy.mockRestore()
  })

  test('two different cards in a random deck roll independently — alternating Math.random lands each on a different side', () => {
    const random_spy = vi.spyOn(Math, 'random')
    const { engine } = makeEngine({ startingSideFor: () => 'random' })
    const c1 = makeCard({ id: 1103, deck_id: 1 })
    const c2 = makeCard({ id: 1104, deck_id: 1 })
    engine.setCards([c1, c2])

    random_spy.mockReturnValueOnce(0.1) // c1 -> 'front'
    const side_1 = engine.startingSideForCard(c1)
    random_spy.mockReturnValueOnce(0.9) // c2 -> 'back'
    const side_2 = engine.startingSideForCard(c2)

    expect(side_1).toBe('front')
    expect(side_2).toBe('back')
    random_spy.mockRestore()
  })

  test('non-random decks ("front"/"back") ignore the memo entirely, for every card', () => {
    const { engine } = makeEngine()
    const front_card = makeCard({ id: 1105, deck_id: 1 })
    const back_card = makeCard({ id: 1106, deck_id: 2 })
    engine.setCards([front_card, back_card])

    expect(engine.startingSideForCard(front_card)).toBe('front')
    expect(engine.startingSideForCard(front_card)).toBe('front')
    expect(engine.startingSideForCard(back_card)).toBe('back')
    expect(engine.startingSideForCard(back_card)).toBe('back')
  })

  test('startingSideForCard returns "front" when no card is given', () => {
    const { engine } = makeEngine()
    expect(engine.startingSideForCard(undefined)).toBe('front')
  })
})

// ── No FE due-filter ─────────────────────────────────────────────────────────

describe('no FE due-filter', () => {
  test('setCards includes every raw card verbatim, including one with a future due date', () => {
    const { engine } = makeEngine()
    const future_due_card = card.one({ traits: 'with_not_due_review', overrides: { deck_id: 1 } })
    const due_card = card.one({ traits: 'with_due_review', overrides: { deck_id: 1 } })

    engine.setCards([future_due_card, due_card])

    expect(engine.cards.value).toHaveLength(2)
    expect(engine.cards.value.map((c) => c.id).sort((a, b) => a - b)).toEqual(
      [future_due_card.id, due_card.id].sort((a, b) => a - b)
    )
  })
})

// ── Computed reads ────────────────────────────────────────────────────────

describe('computed reads', () => {
  test('reviewed_count / current_index / next_card read 0/0/second-card before any review', () => {
    const { engine } = makeEngine()
    const c1 = makeCard({ id: 1001, deck_id: 1 })
    const c2 = makeCard({ id: 1002, deck_id: 1 })
    engine.setCards([c1, c2])
    engine.startSession()

    expect(engine.reviewed_count.value).toBe(0)
    expect(engine.current_index.value).toBe(0)
    expect(engine.next_card.value?.id).toBe(c2.id)
  })

  test('reviewed_count / current_index / next_card reflect one reviewed card, read fresh after the review', () => {
    const { engine } = makeEngine()
    const c1 = makeCard({ id: 1004, deck_id: 1 })
    const c2 = makeCard({ id: 1005, deck_id: 1 })
    engine.setCards([c1, c2])
    engine.startSession()

    engine.reviewCard(Rating.Good)

    // Fresh reads (not preceded by a read of the same computed before the
    // mutation) — cards/reviewed_count/current_index/next_card are declared
    // as `computed(() => cards.value...)`, deriving from the `_cards_in_deck`
    // shallowRef; reviewCard mutates a card's `.state` in place rather than
    // reassigning `_cards_in_deck`, so a computed already evaluated before
    // the mutation stays cached/stale until something reassigns the array.
    expect(engine.reviewed_count.value).toBe(1)
    expect(engine.current_index.value).toBe(1)
    expect(engine.next_card.value).toBeUndefined()
  })

  test('display_side is "front" while studying and "cover" once the session summarizes', async () => {
    const { engine } = makeEngine()
    engine.setCards([makeCard({ id: 1003, deck_id: 1 })])
    engine.startSession()
    expect(engine.display_side.value).toBe('front')

    await engine.reviewCard(Rating.Good)
    await flush()

    // Once the pending save settles the engine reaches `summary`, and
    // display_side ('studying' ? current_card_side : 'cover') resolves to cover.
    expect(engine.display_side.value).toBe('cover')
  })
})

// ── orderCards wiring ───────────────────────────────────────────────────────

describe('orderCards', () => {
  test('setCards runs the raw cards through the injected orderCards, preserving every card', () => {
    const { engine } = makeEngine({ orderCards: (cards) => [...cards].reverse() })
    const cards = Array.from({ length: 8 }, (_, i) => makeCard({ id: 2000 + i, deck_id: 1 }))

    engine.setCards(cards)

    expect(engine.cards.value).toHaveLength(8)
    expect(new Set(engine.cards.value.map((c) => c.id))).toEqual(new Set(cards.map((c) => c.id)))
  })

  test('setCards uses the orderCards result verbatim as the queue order', () => {
    const { engine } = makeEngine({ orderCards: (cards) => [...cards].reverse() })
    const c1 = makeCard({ id: 3001, deck_id: 1 })
    const c2 = makeCard({ id: 3002, deck_id: 1 })

    engine.setCards([c1, c2])

    expect(engine.cards.value.map((c) => c.id)).toEqual([c2.id, c1.id])
  })
})

// ── reviewCard no-op guard ──────────────────────────────────────────────────

describe('reviewCard no-op guard', () => {
  test('reviewCard(grade) is a no-op when there is no active card', () => {
    const { engine, onChange } = makeEngine()
    engine.setCards([])
    onChange.mockClear()

    expect(() => engine.reviewCard(Rating.Good)).not.toThrow()
    expect(onChange).not.toHaveBeenCalled()
  })
})

// ── Persistence contract ───────────────────────────────────────

describe('persistence contract — onChange fires on every state-changing mutation', () => {
  test('setCards triggers onChange', () => {
    const { engine, onChange } = makeEngine()
    engine.setCards([makeCard({ deck_id: 1 })])
    expect(onChange).toHaveBeenCalled()
  })

  test('reviewCard(grade) triggers onChange', () => {
    const { engine, onChange } = makeEngine()
    engine.setCards([makeCard({ deck_id: 1 })])
    onChange.mockClear()

    engine.reviewCard(Rating.Good)

    expect(onChange).toHaveBeenCalled()
  })

  test('dropCard triggers onChange', () => {
    const { engine, onChange } = makeEngine()
    const c1 = makeCard({ deck_id: 1 })
    engine.setCards([c1])
    onChange.mockClear()

    engine.dropCard(c1.id)

    expect(onChange).toHaveBeenCalled()
  })

  test('restoreCards triggers onChange', () => {
    const { engine, onChange } = makeEngine()
    const c1 = makeCard({ deck_id: 1 })
    onChange.mockClear()

    engine.restoreCards([c1], { card_ids: [c1.id], results: [], completed: false })

    expect(onChange).toHaveBeenCalled()
  })
})

// ── Review-save failure surface ────────────────────────────────

describe('review-save failure surface', () => {
  test('the save payload carries card_id, deck_id, card, log, and session_id', () => {
    const { engine } = makeEngine()
    engine.setCards([makeCard({ id: 502, deck_id: 2 })])
    engine.startSession()

    engine.reviewCard(Rating.Good)

    expect(saveMock).toHaveBeenCalledWith({
      card_id: 502,
      deck_id: 2,
      card: expect.any(Object),
      log: expect.any(Object),
      session_id: SESSION_ID
    })
  })

  test('does not call save when the card has no id', () => {
    const { engine } = makeEngine()
    engine.setCards([{ ...makeCard({ deck_id: 1 }), id: undefined }])
    engine.startSession()

    engine.reviewCard(Rating.Good)

    expect(saveMock).not.toHaveBeenCalled()
  })
})

// ── Durable-review lifecycle ───────────────────────────────────

describe('durable-review lifecycle', () => {
  test('a rated card is recorded pending, not counted durable, until its save confirms', () => {
    // A save that never resolves keeps the card pending.
    saveMock.mockReturnValueOnce(new Promise(() => {}))
    const { engine } = makeEngine()
    engine.setCards([makeCard({ id: 541, deck_id: 1 }), makeCard({ id: 542, deck_id: 1 })])
    engine.startSession()

    engine.reviewCard(Rating.Good)

    expect(engine.cards.value.find((c) => c.id === 541).state).toBe('pending')
    expect(engine.reviewed_count.value).toBe(1)
    // Pending is optimistic only — not yet safe to persist for a resume.
    expect(snapshotOf(engine.record.value).results.some((r) => r.card_id === 541)).toBe(false)
  })

  test('re-rating a card re-served as unreviewed on resume produces a single result entry', () => {
    const { engine } = makeEngine()
    const c1 = makeCard({ id: 551, deck_id: 1 })
    const c2 = makeCard({ id: 552, deck_id: 1 })
    // Resume where c1 was rated but its save never confirmed: only c2 is durable.
    engine.restoreCards([c1, c2], {
      card_ids: [c1.id, c2.id],
      results: [
        {
          card_id: c2.id,
          is_new: true,
          before_interval: 0,
          after_interval: 1,
          lapses: 0,
          passed: true
        }
      ],
      completed: false
    })

    // c1 comes back unreviewed and is the active card; re-rate it.
    expect(engine.active_card.value?.id).toBe(c1.id)
    engine.reviewCard(Rating.Good)

    expect(engine.results.value.filter((r) => r.card_id === c1.id)).toHaveLength(1)
  })

  test('holds the summary until a slow pending save resolves, then opens it', async () => {
    let resolveSave
    saveMock.mockReturnValueOnce(new Promise((resolve) => (resolveSave = resolve)))
    const { engine } = makeEngine()
    engine.setCards([makeCard({ id: 561, deck_id: 1 })])
    engine.startSession()

    engine.reviewCard(Rating.Good)
    await flush()
    // Last card reviewed but its save is still in flight — summary is held.
    expect(engine.state.value).toBe('studying')

    resolveSave('saved')
    await flush()

    expect(engine.state.value).toBe('summary')
    expect(engine.cards.value.find((c) => c.id === 561).state).toBe('saved')
  })

  test('force-fails a still-pending save at the 1s summary deadline', async () => {
    vi.useFakeTimers()
    // A save that never settles on its own.
    saveMock.mockReturnValueOnce(new Promise(() => {}))
    const { engine } = makeEngine()
    engine.setCards([makeCard({ id: 571, deck_id: 1 })])
    engine.startSession()

    engine.reviewCard(Rating.Good)
    await vi.advanceTimersByTimeAsync(1000)

    expect(engine.state.value).toBe('summary')
    expect(engine.cards.value.find((c) => c.id === 571).state).toBe('failed')
    expect(engine.results.value.some((r) => r.card_id === 571)).toBe(false)
    vi.useRealTimers()
  })
})

// ── Restore queue lock ──────────────────────────────────────────────────────

describe('restore queue lock', () => {
  test('rebuilds a reviewed card from the fetched card — carrying its full back text/images, not a stub', () => {
    const { engine } = makeEngine()
    const c1 = makeCard({
      id: 601,
      deck_id: 1,
      back_text: 'Full back text',
      back_image_path: 'img.png'
    })
    const c2 = makeCard({ id: 602, deck_id: 1 })
    const persisted = {
      card_ids: [c1.id, c2.id],
      results: [
        {
          card_id: c1.id,
          is_new: true,
          before_interval: 0,
          after_interval: 1,
          lapses: 0,
          passed: true
        }
      ],
      completed: false
    }

    // raw is the WHOLE locked queue now — reviewed cards are fetched too.
    engine.restoreCards([c1, c2], persisted)

    const restored_c1 = engine.cards.value.find((c) => c.id === c1.id)
    expect(restored_c1.state).toBe('saved')
    expect(restored_c1.back_text).toBe('Full back text')
    expect(restored_c1.back_image_path).toBe('img.png')
  })

  test('stamps a persisted (durably-saved) card as saved, so active_card and _advance never re-serve it', async () => {
    const { engine } = makeEngine()
    const c1 = makeCard({ id: 605, deck_id: 1 })
    const c2 = makeCard({ id: 606, deck_id: 1 })
    const persisted = {
      card_ids: [c1.id, c2.id],
      results: [
        {
          card_id: c1.id,
          is_new: false,
          before_interval: 1,
          after_interval: 2,
          lapses: 0,
          passed: false
        }
      ],
      completed: false
    }

    engine.restoreCards([c1, c2], persisted)

    expect(engine.active_card.value?.id).toBe(c2.id)
    expect(engine.cards.value.find((c) => c.id === c1.id).state).toBe('saved')

    // Advance past c2 (the only unreviewed card) — c1 must never resurface.
    await engine.reviewCard(Rating.Good)
    await flush()
    expect(engine.state.value).toBe('summary')
  })

  test('drops a persisted card id the restore fetch did not return (deleted mid-session)', () => {
    const { engine } = makeEngine()
    const c1 = makeCard({ id: 603, deck_id: 1 })

    // c2's id is persisted but not present in the fetched `raw` — deleted mid-session.
    engine.restoreCards([c1], { card_ids: [c1.id, 999], results: [], completed: false })

    expect(engine.cards.value.map((c) => c.id)).toEqual([c1.id])
  })

  test('excludes a raw card not present in persisted.card_ids (locked-queue guarantee)', () => {
    const { engine } = makeEngine()
    const c1 = makeCard({ id: 607, deck_id: 1 })
    const leaked = makeCard({ id: 608, deck_id: 1 })

    engine.restoreCards([c1, leaked], { card_ids: [c1.id], results: [], completed: false })

    expect(engine.cards.value.map((c) => c.id)).toEqual([c1.id])
  })
})

// ── Other mutations ──────────────────────────────────────────────────────────

describe('dropCard', () => {
  test('advances active_card when the active card is dropped', () => {
    const { engine } = makeEngine()
    const c1 = makeCard({ id: 701, deck_id: 1 })
    const c2 = makeCard({ id: 702, deck_id: 1 })
    engine.setCards([c1, c2])

    engine.dropCard(c1.id)

    expect(engine.active_card.value?.id).toBe(c2.id)
  })

  test('dropping the last remaining card transitions to summary', () => {
    const { engine } = makeEngine()
    const c1 = makeCard({ id: 703, deck_id: 1 })
    engine.setCards([c1])

    engine.dropCard(c1.id)

    expect(engine.state.value).toBe('summary')
    expect(engine.active_card.value).toBeUndefined()
  })
})

describe('updateCard', () => {
  test('patches the matching card and active_card when it is the active one', () => {
    const { engine } = makeEngine()
    const c1 = makeCard({ id: 801, deck_id: 1 })
    engine.setCards([c1])

    engine.updateCard(c1.id, { front_text: 'Updated' })

    expect(engine.cards.value.find((c) => c.id === c1.id)?.front_text).toBe('Updated')
    expect(engine.active_card.value?.front_text).toBe('Updated')
  })
})

describe('flipCurrentCard sfx', () => {
  test('emits card.flip-away when flipping away from the starting side, card.flip-back when flipping back', () => {
    const { engine } = makeEngine()
    engine.setCards([makeCard({ id: 901, deck_id: 1 })])
    engine.startSession()

    mockEmitSfx.mockClear()
    engine.flipCurrentCard()
    expect(mockEmitSfx).toHaveBeenCalledWith('card.flip-away')

    mockEmitSfx.mockClear()
    engine.flipCurrentCard()
    expect(mockEmitSfx).toHaveBeenCalledWith('card.flip-back')
  })
})

describe('stop', () => {
  function startedEngine(card_ids = [1001, 1002]) {
    const made = makeEngine()
    made.engine.setCards(card_ids.map((id) => makeCard({ id, deck_id: 1 })))
    made.engine.startSession()
    made.onChange.mockClear()
    return made
  }

  test('with nothing in flight it reaches summary synchronously and persists the summary state', () => {
    const { engine, onChange } = startedEngine()
    let state_seen_by_onChange
    onChange.mockImplementation(() => (state_seen_by_onChange = engine.state.value))

    engine.stop()

    expect(engine.state.value).toBe('summary')
    expect(state_seen_by_onChange).toBe('summary')
  })

  test('with a save in flight it holds, then force-fails the save at the 1s deadline', async () => {
    vi.useFakeTimers()
    saveMock.mockReturnValueOnce(new Promise(() => {}))
    const { engine } = startedEngine()

    engine.reviewCard(Rating.Good)
    engine.stop()
    await vi.advanceTimersByTimeAsync(999)

    expect(engine.state.value).toBe('studying')

    await vi.advanceTimersByTimeAsync(1)

    expect(engine.state.value).toBe('summary')
    expect(engine.cards.value.find((c) => c.id === 1001).state).toBe('failed')
    vi.useRealTimers()
  })

  test('ignores reviews and flips while holding for pending saves', async () => {
    vi.useFakeTimers()
    saveMock.mockReturnValueOnce(new Promise(() => {}))
    const { engine } = startedEngine([1011, 1012, 1013])

    engine.reviewCard(Rating.Good)
    engine.stop()
    const side_before = engine.current_card_side.value
    engine.reviewCard(Rating.Good)
    engine.flipCurrentCard()

    expect(engine.active_card.value?.id).toBe(1012)
    expect(engine.cards.value.find((c) => c.id === 1012).state).toBe('unreviewed')
    expect(engine.current_card_side.value).toBe(side_before)
    expect(saveMock).toHaveBeenCalledOnce()

    await vi.advanceTimersByTimeAsync(1000)
    vi.useRealTimers()
  })

  test('is_ending is true only while holding for pending saves', async () => {
    vi.useFakeTimers()
    saveMock.mockReturnValueOnce(new Promise(() => {}))
    const { engine } = startedEngine()

    expect(engine.is_ending.value).toBe(false)

    engine.reviewCard(Rating.Good)
    engine.stop()

    expect(engine.is_ending.value).toBe(true)

    await vi.advanceTimersByTimeAsync(1000)

    expect(engine.is_ending.value).toBe(false)
    vi.useRealTimers()
  })

  test('a card dropped while holding leaves the queue and results without re-entering the finish', async () => {
    vi.useFakeTimers()
    saveMock.mockReturnValueOnce(new Promise(() => {}))
    const { engine } = startedEngine([1031, 1032, 1033])

    engine.reviewCard(Rating.Good)
    engine.stop()
    engine.dropCard(1032)

    expect(engine.cards.value.map((c) => c.id)).toEqual([1031, 1033])
    expect(engine.results.value.some((r) => r.card_id === 1032)).toBe(false)
    expect(engine.state.value).toBe('studying')
    expect(mockCloseSessionMutate).not.toHaveBeenCalled()

    await vi.advanceTimersByTimeAsync(1000)

    expect(engine.state.value).toBe('summary')
    expect(engine.cards.value.map((c) => c.id)).toEqual([1031, 1033])
    expect(mockCloseSessionMutate).toHaveBeenCalledOnce()
    vi.useRealTimers()
  })

  test('is a no-op from the cover', () => {
    const { engine, onChange } = makeEngine()
    engine.setCards([makeCard({ id: 1021, deck_id: 1 })])
    onChange.mockClear()

    engine.stop()

    expect(engine.state.value).toBe('cover')
    expect(onChange).not.toHaveBeenCalled()
  })

  test('is a no-op once the summary is showing', () => {
    const { engine, onChange } = makeEngine()
    engine.setCards([])
    onChange.mockClear()

    engine.stop()

    expect(engine.state.value).toBe('summary')
    expect(onChange).not.toHaveBeenCalled()
  })

  test('a second stop is safe, during the hold and after it', async () => {
    vi.useFakeTimers()
    saveMock.mockReturnValueOnce(new Promise(() => {}))
    const { engine, onChange } = startedEngine()

    engine.reviewCard(Rating.Good)
    engine.stop()
    onChange.mockClear()
    engine.stop()

    expect(onChange).not.toHaveBeenCalled()

    await vi.advanceTimersByTimeAsync(1000)
    engine.stop()

    expect(engine.state.value).toBe('summary')
    vi.useRealTimers()
  })
})

describe('closing the session', () => {
  function startedEngine(card_ids = [1101, 1102]) {
    const made = makeEngine()
    made.engine.setCards(card_ids.map((id) => makeCard({ id, deck_id: 1 })))
    made.engine.startSession()
    return made
  }

  test('never closes on the cover or while studying', () => {
    const { engine } = makeEngine()
    engine.setCards([makeCard({ id: 1111, deck_id: 1 }), makeCard({ id: 1112, deck_id: 1 })])
    engine.startSession()
    engine.reviewCard(Rating.Good)

    expect(engine.state.value).toBe('studying')
    expect(mockCloseSessionMutate).not.toHaveBeenCalled()
  })

  test('closes once on a natural finish once its saves confirm', async () => {
    const { engine } = startedEngine()

    engine.reviewCard(Rating.Good)
    engine.reviewCard(Rating.Good)
    await flush()

    expect(mockCloseSessionMutate).toHaveBeenCalledOnce()
  })

  test('closes once after the hold for pending saves, not before', async () => {
    let resolveSave
    saveMock.mockReturnValueOnce(new Promise((resolve) => (resolveSave = resolve)))
    const { engine } = startedEngine([1121])

    engine.reviewCard(Rating.Good)
    await flush()

    expect(mockCloseSessionMutate).not.toHaveBeenCalled()

    resolveSave('saved')
    await flush()

    expect(mockCloseSessionMutate).toHaveBeenCalledOnce()
  })

  test('closes once on stop, with the summary state already set', () => {
    const { engine } = startedEngine()
    let state_seen
    mockCloseSessionMutate.mockImplementationOnce(() => (state_seen = engine.state.value))

    engine.stop()
    engine.stop()

    expect(mockCloseSessionMutate).toHaveBeenCalledOnce()
    expect(state_seen).toBe('summary')
  })

  test('closes once when setCards gets an empty queue', () => {
    const { engine } = makeEngine()

    engine.setCards([])

    expect(mockCloseSessionMutate).toHaveBeenCalledOnce()
  })

  test('a restore into a completed session flushes the decks without closing', () => {
    const { engine } = makeEngine()
    const c1 = makeCard({ id: 1131, deck_id: 1 })

    engine.restoreCards([c1], { card_ids: [c1.id], results: [], completed: true })

    expect(mockFlushDeckReviews).toHaveBeenCalledOnce()
    expect(mockFlushDeckReviews).toHaveBeenCalledWith([1, 2])
    expect(mockCloseSessionMutate).not.toHaveBeenCalled()
  })

  test('a live end flushes the decks and closes the session', () => {
    const { engine } = startedEngine()

    engine.stop()

    expect(mockFlushDeckReviews).toHaveBeenCalledWith([1, 2])
    expect(mockCloseSessionMutate).toHaveBeenCalledExactlyOnceWith(SESSION_ID)
  })

  test('closes once when a restore has nothing left unreviewed, even if not completed', () => {
    const { engine } = makeEngine()
    const c1 = makeCard({ id: 1141, deck_id: 1 })
    const result = { card_id: c1.id, deck_id: 1, passed: true }

    engine.restoreCards([c1], { card_ids: [c1.id], results: [result], completed: false })

    expect(mockCloseSessionMutate).toHaveBeenCalledExactlyOnceWith(SESSION_ID)
  })

  test('does not close when a restore lands on the cover', () => {
    const { engine } = makeEngine()
    const c1 = makeCard({ id: 1151, deck_id: 1 })

    engine.restoreCards([c1], { card_ids: [c1.id], results: [], completed: false })

    expect(engine.state.value).toBe('cover')
    expect(mockCloseSessionMutate).not.toHaveBeenCalled()
  })
})

describe('awards', () => {
  function cardsNumbered(count) {
    return Array.from({ length: count }, (_, index) => makeCard({ id: 1301 + index, deck_id: 1 }))
  }

  test('hands a clip award to the award runner on the fifth pass', () => {
    const { engine, award } = makeEngine()
    engine.setCards(cardsNumbered(6))
    engine.startSession()

    for (let index = 0; index < 4; index++) engine.reviewCard(Rating.Good)

    expect(award).not.toHaveBeenCalled()

    engine.reviewCard(Rating.Good)

    expect(award).toHaveBeenCalledExactlyOnceWith({ kind: 'award-clip', count: 5, recover: false })
  })

  test('hands the bonus award to the award runner on a live end', async () => {
    const { engine, award } = makeEngine()
    engine.setCards(cardsNumbered(2))
    engine.startSession()

    engine.reviewCard(Rating.Good)
    await flush()
    engine.stop()

    expect(award).toHaveBeenLastCalledWith(
      expect.objectContaining({ kind: 'award-bonus', recover: false })
    )
  })
})

describe('editing the active card mid-study', () => {
  test('rating a card after an edit does not re-serve it and counts it as reviewed', () => {
    const { engine } = makeEngine()
    const c1 = makeCard({ id: 1201, deck_id: 1 })
    const c2 = makeCard({ id: 1202, deck_id: 1 })
    engine.setCards([c1, c2])
    engine.startSession()

    engine.updateCard(c1.id, { front_text: 'Edited' })
    engine.reviewCard(Rating.Good)

    expect(engine.active_card.value?.id).toBe(c2.id)
    expect(engine.reviewed_count.value).toBe(1)
    expect(engine.cards.value.find((c) => c.id === c1.id).state).toBe('pending')
  })

  test('the active card is the queue entry, so an edit shows on both', () => {
    const { engine } = makeEngine()
    const c1 = makeCard({ id: 1211, deck_id: 1 })
    engine.setCards([c1])

    engine.updateCard(c1.id, { front_text: 'Edited' })

    expect(engine.active_card.value).toBe(engine.cards.value[0])
    expect(engine.active_card.value.front_text).toBe('Edited')
  })

  test('editing a reviewed card from the summary patches its queue entry', async () => {
    const { engine } = makeEngine()
    const c1 = makeCard({ id: 1221, deck_id: 1 })
    engine.setCards([c1])
    engine.startSession()
    engine.reviewCard(Rating.Good)
    await flush()

    engine.updateCard(c1.id, { back_text: 'Fixed' })

    expect(engine.state.value).toBe('summary')
    expect(engine.cards.value[0]).toMatchObject({ id: c1.id, back_text: 'Fixed', state: 'saved' })
    expect(engine.active_card.value).toBeUndefined()
  })
})
