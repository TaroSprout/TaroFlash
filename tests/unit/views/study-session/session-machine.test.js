import { describe, test, expect } from 'vite-plus/test'
import { Rating } from 'ts-fsrs'
import { step } from '@/views/study-session/session-machine'
import { INITIAL } from '@/views/study-session/session-state'
import { UNOPENED } from '@/views/study-session/session-boot'
import { NO_ANNOUNCEMENTS } from '@/views/study-session/award-announcement'
import { liveSession, studyEntry, studyState } from '@tests/fixtures/study-session'

const NOW = new Date('2026-03-01T12:00:00Z')

const REWARDING = { at: NOW, rewarding: true }
const UNREWARDED = { at: NOW, rewarding: false }

const FORGOTTEN = {
  state: 'Review',
  stability: 1,
  difficulty: 5,
  due: '2025-01-02T00:00:00Z',
  last_review: '2025-01-01T00:00:00Z',
  reps: 3,
  lapses: 0,
  scheduled_days: 1,
  elapsed_days: 0,
  learning_steps: 0
}

const DECKS = [{ id: 1, title: 'Deck', starting_side: 'front' }]

function live({ phase = 'studying', queue = [1, 2, 3], entries = [] } = {}) {
  const session = liveSession({ phase, queue, entries, decks: DECKS })
  const cards = new Map(session.cards)
  cards.set(1, { id: 1, deck_id: 1, review: FORGOTTEN })

  return { ...session, cards }
}

const flinging = (card_id = 1, grade = Rating.Good) => ({ phase: 'flinging', card_id, grade })

function flung(session = live()) {
  return studyState(session, { handoff: flinging(), flip: { card_id: 1, side: 'back' } })
}

function land(state, ctx = REWARDING) {
  return step(state, { type: 'fling-landed' }, ctx)
}

function intend(state, intent, ctx = REWARDING) {
  return step(state, { type: 'intent', intent }, ctx)
}

function persistsOf(effects) {
  return effects.filter((effect) => effect.kind === 'persist')
}

describe('INITIAL', () => {
  test('holds the unopened session with an idle, loading UI', () => {
    expect(INITIAL.session).toBe(UNOPENED)
    expect(INITIAL.ui).toEqual({
      position: { phase: 'study', stage: 'loading', overlay: null },
      handoff: { phase: 'idle' },
      announcements: NO_ANNOUNCEMENTS,
      flip: null,
      primed: null,
      preview_at: null
    })
  })

  test('opening it asks for the bootstrap of the deck ids', () => {
    const { state, effects } = step(
      INITIAL,
      { type: 'opened', deck_ids: [1], stored: undefined },
      REWARDING
    )

    expect(state.session).toMatchObject({ status: 'loading', deck_ids: [1], attempt: 1 })
    expect(effects).toEqual([{ kind: 'fetch-bootstrap', attempt: 1, deck_ids: [1] }])
  })
})

describe('a landed fling', () => {
  test('grades the card, saves it, and hands off to the next card in one step', () => {
    const { state, effects } = land(flung(), UNREWARDED)

    expect(state.session.record.entries).toMatchObject([{ card_id: 1, save: 'pending' }])
    expect(effects).toContainEqual(expect.objectContaining({ kind: 'save' }))
    expect(state.ui.handoff).toEqual({ phase: 'flipping-in', incoming_id: 2, side: 'front' })
  })

  test('resets the flip of the graded card', () => {
    expect(land(flung()).state.ui.flip).toBeNull()
  })

  test('refreezes the rating preview on the incoming card', () => {
    const later = { ...REWARDING, at: new Date('2026-03-02T12:00:00Z') }

    expect(land(flung(), later).state.ui.preview_at).toEqual({ card_id: 2, at: later.at })
  })

  test('grades at the clock of its step', () => {
    const { state } = land(flung())

    expect(state.session.record.entries[0].review.last_review).toEqual(NOW)
  })

  test('persists the record once', () => {
    expect(persistsOf(land(flung()).effects)).toHaveLength(1)
  })
})

describe('reward gating', () => {
  test('with rewards on, an earned award is handed out and announced', () => {
    const { state, effects } = land(flung(), REWARDING)

    expect(effects).toContainEqual(expect.objectContaining({ kind: 'award-close-call' }))
    expect(state.ui.announcements.queue).toMatchObject([{ key: 'close-call-1' }])
    expect(state.ui.handoff).toEqual({ phase: 'announcing', incoming_id: 2 })
  })

  test('with rewards off, the award is neither handed out nor announced', () => {
    const { state, effects } = land(flung(), UNREWARDED)

    expect(effects.some((effect) => effect.kind.startsWith('award-'))).toBe(false)
    expect(state.ui.announcements).toBe(NO_ANNOUNCEMENTS)
  })

  test('with rewards off, the record still counts what was earned', () => {
    const { state } = land(flung(), UNREWARDED)

    expect(state.session.record.awarded.close_calls).toBe(1)
  })
})

describe('leaving mid-fling', () => {
  test('grades the flung card, then leaves, persisting once', () => {
    const { state, effects } = intend(flung(), { kind: 'leave' })

    expect(state.session.record.entries).toMatchObject([{ card_id: 1 }])
    expect(state.session.record.phase).toBe('ending')
    expect(state.ui.handoff).toEqual({ phase: 'idle' })
    expect(state.ui.flip).toBeNull()
    expect(persistsOf(effects)).toHaveLength(1)
  })

  test('a fling whose card is no longer gradable only leaves', () => {
    const { state } = intend(flung(live({ phase: 'ending' })), { kind: 'leave' })

    expect(state.session.record.entries).toEqual([])
  })
})

describe('prompt answers', () => {
  test('a confirmed delete asks to delete the live cards', () => {
    const session = live()

    const { effects } = step(
      studyState(session),
      { type: 'delete-confirmed', card_ids: [2, 3] },
      REWARDING
    )

    expect(effects).toEqual([
      { kind: 'delete-cards', cards: [session.cards.get(2), session.cards.get(3)] }
    ])
  })

  test('a move drops only the cards that left their deck', () => {
    const at = studyState(live())

    const { state } = step(at, { type: 'cards-moved', card_ids: [2, 3], deck_id: 1 }, REWARDING)

    expect(state).toBe(at)
  })

  test('a move to another deck drops the cards in one persist', () => {
    const { state, effects } = step(
      studyState(live()),
      { type: 'cards-moved', card_ids: [2, 3], deck_id: 9 },
      REWARDING
    )

    expect(state.session.record.queue).toEqual([1])
    expect(persistsOf(effects)).toHaveLength(1)
  })
})

describe('edit-face', () => {
  test('over the study editor, saves the edited face and marks the session saving', () => {
    const position = { phase: 'study', stage: 'studying', overlay: { kind: 'edit', card_id: 1 } }
    const session = live()

    const { state, effects } = intend(studyState(session, { position }), {
      kind: 'edit-face',
      side: 'back',
      text: 'Answer'
    })

    expect(state.session.saving).toBe(true)
    expect(effects).toEqual([
      { kind: 'save-card', card: session.cards.get(1), values: { back_text: 'Answer' } }
    ])
  })
})

describe('an input that changes nothing', () => {
  test('returns the very same state', () => {
    const at = studyState(live({ entries: [studyEntry(1)] }))

    expect(step(at, { type: 'flip-in-done' }, REWARDING)).toEqual({ state: at, effects: [] })
    expect(step(at, { type: 'retried' }, REWARDING).state).toBe(at)
  })
})
