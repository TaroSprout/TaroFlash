import { describe, test, expect } from 'vite-plus/test'
import { Rating } from 'ts-fsrs'
import { step } from '@/views/study-session/session-machine'
import { INITIAL } from '@/views/study-session/session-state'
import { sessionViewOf } from '@/views/study-session/session-view'
import { UNOPENED } from '@/views/study-session/session-boot'
import { liveSession, studyEntry, studyState } from '@tests/fixtures/study-session'

const NOW = new Date('2026-03-01T12:00:00Z')

const REWARDING = { at: NOW, rewarding: true, loadout: [] }
const UNREWARDED = { at: NOW, rewarding: false, loadout: [] }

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

function idle(session = live()) {
  return studyState(session, { flip: { card_id: 1, side: 'back' }, primed: Rating.Good })
}

function graded(state = idle(), grade = Rating.Good, ctx = REWARDING) {
  return step(state, { type: 'intent', intent: { kind: 'grade', grade } }, ctx)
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
      flip: null,
      primed: null,
      preview_at: null,
      start_held: false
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

describe('a grade', () => {
  test('commits the review at its intent, saving the card while it flies', () => {
    const { state, effects } = graded(idle(), Rating.Good, UNREWARDED)

    expect(state.session.record.entries).toMatchObject([{ card_id: 1, save: 'pending' }])
    expect(effects).toContainEqual(expect.objectContaining({ kind: 'save' }))
    expect(persistsOf(effects)).toHaveLength(1)
    expect(effects).toContainEqual({ kind: 'fling', grade: Rating.Good })
  })

  test('holds the departing card on the side it showed, with its own rating preview', () => {
    const before = idle()
    const { state } = graded(before)

    expect(state.ui.handoff).toEqual({
      phase: 'flinging',
      outgoing: sessionViewOf(before.session).active_card,
      side: 'back',
      preview_at: before.ui.preview_at
    })
  })

  test('grades at the clock of its step', () => {
    const { state } = graded()

    expect(state.session.record.entries[0].review.last_review).toEqual(NOW)
  })

  test('clears the primed grade and the flip of the graded card', () => {
    const { state } = graded()

    expect(state.ui.primed).toBeNull()
    expect(state.ui.flip).toBeNull()
  })

  test('refreezes the rating preview on the incoming card', () => {
    const later = { ...REWARDING, at: new Date('2026-03-02T12:00:00Z') }

    expect(graded(idle(), Rating.Good, later).state.ui.preview_at).toEqual({
      card_id: 2,
      at: later.at
    })
  })

  test('is refused while a card is still in flight', () => {
    const flying = graded().state

    expect(graded(flying)).toEqual({ state: flying, effects: [] })
  })
})

describe('a landed fling', () => {
  test('flips the incoming card in, persisting nothing', () => {
    const { state, effects } = land(graded(idle(), Rating.Good, UNREWARDED).state, UNREWARDED)

    expect(state.ui.handoff).toEqual({ phase: 'flipping-in', incoming_id: 2, side: 'front' })
    expect(effects).toEqual([{ kind: 'sfx', id: 'nav.page-forward' }])
  })

  test('holds the study page through a summary reached mid-flight, then opens the payout', () => {
    const flying = graded(idle(live({ queue: [1] })), Rating.Good, UNREWARDED).state
    const settled = step(
      flying,
      { type: 'save-settled', card_id: 1, outcome: 'saved', roll: 0 },
      UNREWARDED
    ).state

    expect(settled.session.record.phase).toBe('summary')
    expect(settled.ui.position).toEqual({ phase: 'study', stage: 'studying', overlay: null })
    expect(settled.ui.handoff.phase).toBe('flinging')

    const { state } = land(settled, UNREWARDED)

    expect(state.ui.position).toEqual({ phase: 'summary', view: { kind: 'payout' } })
    expect(state.ui.handoff).toEqual({ phase: 'idle' })
  })
})

describe('reward gating', () => {
  function passed(firings = []) {
    const queue = [1, 2, 3, 4, 5, 6]
    const entries = [1, 2, 3, 4, 5].map((card_id) => studyEntry(card_id))
    const score = { base: 1, fortune: 1, scored: [1, 2, 3, 4, 5], firings }
    const session = liveSession({ queue, entries, score, decks: DECKS })

    return studyState(session)
  }

  function awardsOf(effects) {
    return effects.filter((effect) => effect.kind === 'bank-score')
  }

  test('a grade hands out nothing mid-session', () => {
    const { effects } = graded(idle(), Rating.Good, REWARDING)

    expect(awardsOf(effects)).toEqual([])
  })

  test('with rewards on, ending the session banks its score once, ahead of the flush', () => {
    const { state, effects } = intend(passed(), { kind: 'leave' }, REWARDING)
    const kinds = effects.map((effect) => effect.kind)

    expect(state.session.record.phase).toBe('summary')
    expect(awardsOf(effects)).toEqual([{ kind: 'bank-score', clips: 1, session_id: 's1' }])
    expect(kinds.indexOf('bank-score')).toBeLessThan(kinds.indexOf('flush'))
    expect(kinds.at(-1)).toBe('persist')
  })

  test('ending with a save still pending banks before persisting the completed snapshot', () => {
    const { state, effects } = graded(passed(), Rating.Good, REWARDING)
    const kinds = effects.map((effect) => effect.kind)
    const [persist] = persistsOf(effects)

    expect(state.session.record.phase).toBe('ending')
    expect(persist.snapshot.completed).toBe(true)
    expect(awardsOf(effects)).toHaveLength(1)
    expect(kinds.indexOf('bank-score')).toBeLessThan(kinds.indexOf('persist'))
  })

  test('with rewards off, ending the session banks nothing', () => {
    const { effects } = intend(passed(), { kind: 'leave' }, UNREWARDED)

    expect(awardsOf(effects)).toEqual([])
  })

  test('with rewards on, ending the session spends the fired power-ups once', () => {
    const { effects } = intend(
      passed([{ card_id: 1, key: 'new_card' }]),
      { kind: 'leave' },
      REWARDING
    )
    const kinds = effects.map((effect) => effect.kind)

    expect(effects).toContainEqual({
      kind: 'spend-charges',
      keys: ['new_card'],
      session_id: 's1'
    })
    expect(kinds.indexOf('spend-charges')).toBe(kinds.lastIndexOf('spend-charges'))
  })

  test('with rewards off, ending the session spends nothing', () => {
    const { effects } = intend(
      passed([{ card_id: 1, key: 'new_card' }]),
      { kind: 'leave' },
      UNREWARDED
    )
    const kinds = effects.map((effect) => effect.kind)

    expect(kinds).not.toContain('spend-charges')
  })
})

describe('leaving mid-fling', () => {
  test('only leaves, letting the already-graded card finish flying', () => {
    const flying = graded().state
    const { state, effects } = intend(flying, { kind: 'leave' })

    expect(state.session.record.entries).toEqual(flying.session.record.entries)
    expect(state.session.record.phase).toBe('ending')
    expect(state.ui.handoff).toBe(flying.ui.handoff)
    expect(persistsOf(effects)).toHaveLength(1)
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

describe('a held start', () => {
  const PENDING = { ...REWARDING, loadout: null }

  test('a start with the loadout still loading holds and waits for it', () => {
    const cover = studyState(live({ phase: 'cover' }))
    const { state, effects } = intend(cover, { kind: 'start' }, PENDING)

    expect(state.ui.start_held).toBe(true)
    expect(state.session).toBe(cover.session)
    expect(effects).toEqual([{ kind: 'await-loadout' }])
  })

  test('the loadout settling with no start held changes nothing', () => {
    const cover = studyState(live({ phase: 'cover' }))

    expect(step(cover, { type: 'loadout-settled' }, REWARDING)).toEqual({
      state: cover,
      effects: []
    })
  })
})
