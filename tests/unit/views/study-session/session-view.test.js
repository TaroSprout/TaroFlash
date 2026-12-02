import { describe, test, expect, vi } from 'vite-plus/test'
import { flushPromises } from '@vue/test-utils'
import { FSRS, Rating, createEmptyCard, generatorParameters } from 'ts-fsrs'
import { step } from '@/views/study-session/session-machine'
import { ratingPreviewOf, sessionViewOf, viewOf } from '@/views/study-session/session-view'
import { previewGrades } from '@/views/study-session/session-grading'
import { indexDecks } from '@/views/study-session/deck-index'
import { createStudySession } from '@/views/study-session/session-engine'
import { activeCardOf } from '@/views/study-session/session-progress'
import { liveSession, studyEntry, studyResult, studyState } from '@tests/fixtures/study-session'

const ACTIVATED = new Date('2026-03-01T12:00:00Z')

const LATER = new Date('2026-03-04T12:00:00Z')

const DECKS = [{ id: 1, title: 'Deck', starting_side: 'front' }]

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

const FIXED_SCHEDULER = new FSRS(generatorParameters({ enable_fuzz: false }))

function live({ queue = [1, 2], served = [] } = {}) {
  const entries = served.map((card_id) => studyEntry(card_id))
  const answers = served.map((card_id) => ({ card_id, passed: true }))
  const session = liveSession({ queue, entries, answers, decks: DECKS })
  const cards = new Map(queue.map((id) => [id, { id, deck_id: 1, review: null }]))

  return { ...session, cards }
}

function withEntries(queue, entries, phase = 'studying') {
  const session = liveSession({ phase, queue, entries, decks: DECKS })
  const cards = new Map(queue.map((id) => [id, { id, deck_id: 1, review: null }]))

  return { ...session, cards }
}

function send(state, event, at) {
  return step(state, event, { at, rewarding: false }).state
}

function graded(state, at) {
  const flinging = send(
    state,
    { type: 'intent', intent: { kind: 'grade', grade: Rating.Good } },
    at
  )

  return send(flinging, { type: 'fling-landed' }, at)
}

function previewOf(state) {
  return ratingPreviewOf({
    session: state.session,
    preview_at: state.ui.preview_at,
    handoff: state.ui.handoff
  })
}

function expectedPreview(card_id, at) {
  const scheduler = indexDecks(DECKS).schedulerFor(1)

  return previewGrades(
    { id: card_id, deck_id: 1, review: null, state: 'unreviewed' },
    scheduler,
    at
  )
}

describe('rating preview instant', () => {
  test('freezes at the moment the card becomes active', () => {
    const state = studyState(live(), {}, ACTIVATED)

    expect(state.ui.preview_at).toEqual({ card_id: 1, at: ACTIVATED })
    expect(previewOf(state)).toEqual(expectedPreview(1, ACTIVATED))
  })

  test('stays frozen while the same card stays active', () => {
    const initial = studyState({ ...live(), saving: true }, {}, ACTIVATED)
    const settled = { type: 'card-save-settled', card_id: 1, values: { front_text: 'x' }, ok: true }

    const state = send(initial, settled, LATER)

    expect(state.session).not.toBe(initial.session)
    expect(state.ui.preview_at).toBe(initial.ui.preview_at)
  })

  test('re-freezes when the next card becomes active', () => {
    const initial = studyState(live(), {}, ACTIVATED)

    const state = graded(initial, LATER)

    expect(state.ui.preview_at).toEqual({ card_id: 2, at: LATER })
    expect(previewOf(state)).toEqual(expectedPreview(2, LATER))
  })

  test('re-freezes when a failed card is served again', () => {
    const session = withEntries([2, 1], [{ ...studyEntry(1), save: 'failed' }])
    const initial = studyState(session, {}, ACTIVATED)

    const state = graded(initial, LATER)

    expect(activeCardOf(state.session)?.id).toBe(1)
    expect(state.ui.preview_at).toEqual({ card_id: 1, at: LATER })
  })

  test('re-freezes when leaving during a pending save moves the active card', () => {
    const entries = [
      { ...studyEntry(1), save: 'failed' },
      { ...studyEntry(2), save: 'pending' }
    ]
    const studying = withEntries([2, 1, 3], entries)
    const initial = studyState(studying, {}, ACTIVATED)

    const state = send(initial, { type: 'intent', intent: { kind: 'leave' } }, LATER)

    expect(activeCardOf(state.session)?.id).toBe(3)
    expect(state.ui.preview_at).toEqual({ card_id: 3, at: LATER })
  })

  test('re-freezes when dropping the active card while ending moves the active card', () => {
    const ending = withEntries([1, 2, 3], [{ ...studyEntry(3), save: 'pending' }], 'ending')
    const initial = studyState(ending, {}, ACTIVATED)

    const state = send(initial, { type: 'cards-moved', card_ids: [1], deck_id: 9 }, LATER)

    expect(activeCardOf(state.session)?.id).toBe(2)
    expect(state.ui.preview_at).toEqual({ card_id: 2, at: LATER })
  })

  test('clears when no card is active', () => {
    const initial = studyState(live({ served: [1] }), {}, ACTIVATED)

    const state = graded(initial, LATER)

    expect(state.ui.preview_at).toBeNull()
    expect(previewOf(state)).toBeUndefined()
  })
})

describe('while the graded card is in flight', () => {
  function flying() {
    const initial = studyState(live(), { flip: { card_id: 1, side: 'back' } }, ACTIVATED)

    return send(initial, { type: 'intent', intent: { kind: 'grade', grade: Rating.Good } }, LATER)
  }

  test('previews the incoming card under the departing one', () => {
    const view = viewOf(flying())

    expect(view.preview_card?.id).toBe(2)
    expect(view.departing?.card.id).toBe(1)
  })

  test('shows the departing card on the side it was graded on', () => {
    expect(viewOf(flying()).display_side).toBe('back')
  })

  test('previews the departing card at the instant it became active', () => {
    expect(viewOf(flying()).rating_preview).toEqual(expectedPreview(1, ACTIVATED))
  })

  test('holds back the earned announcement until the card lands', () => {
    const session = live()
    const cards = new Map(session.cards)
    cards.set(1, { id: 1, deck_id: 1, review: FORGOTTEN })
    const initial = studyState({ ...session, cards }, {}, ACTIVATED)

    const graded = step(
      initial,
      { type: 'intent', intent: { kind: 'grade', grade: Rating.Good } },
      { at: LATER, rewarding: true }
    ).state

    expect(graded.ui.announcements.queue).not.toHaveLength(0)
    expect(viewOf(graded).announcement).toBeNull()
  })

  test('drops the departing card once it lands', () => {
    const view = viewOf(send(flying(), { type: 'fling-landed' }, LATER))

    expect(view.departing).toBeNull()
    expect(view.display_side).toBe('front')
  })
})

describe('primed grade', () => {
  test('a primed grade reads back from the view until it is cleared', () => {
    const initial = studyState(live(), {}, ACTIVATED)

    const primed = send(initial, { type: 'grade-primed', grade: Rating.Easy }, ACTIVATED)
    const cleared = send(primed, { type: 'grade-primed', grade: null }, ACTIVATED)

    expect(viewOf(primed).primed).toBe(Rating.Easy)
    expect(viewOf(cleared).primed).toBeNull()
  })
})

describe('session reads', () => {
  test('a loading session sits on the cover with the start disabled', () => {
    const view = sessionViewOf({ status: 'loading', deck_ids: [1], attempt: 1, decks: [] })

    expect(view).toMatchObject({
      cards: [],
      active_card: undefined,
      results: [],
      current_index: 0,
      is_cover: true,
      can_start: false,
      loading: true,
      saving: false
    })
  })

  test('a live cover is ready to start', () => {
    const session = { ...live(), record: { ...live().record, phase: 'cover' } }

    const view = sessionViewOf(session)

    expect(view.is_cover).toBe(true)
    expect(view.can_start).toBe(true)
    expect(view.loading).toBe(false)
  })

  test('the active card is the queue entry past the served cards', () => {
    const view = sessionViewOf(live({ served: [1] }))

    expect(view.active_card).toBe(view.cards[1])
    expect(view.current_index).toBe(1)
    expect(view.results).toEqual([studyResult(1)])
  })

  test('saving reads the live session flag', () => {
    const view = sessionViewOf({ ...live(), saving: true })

    expect(view.saving).toBe(true)
  })

  test('the payout tally counts the correct, total, and new results', () => {
    const session = live()
    const results = [
      { card_id: 1, passed: true, is_new: true, lapses: 0 },
      { card_id: 2, passed: true, is_new: false, lapses: 0 },
      { card_id: 3, passed: false, is_new: false, lapses: 0 }
    ]
    const entries = results.map((result) => ({ ...studyEntry(result.card_id), result }))

    const record = { ...session.record, entries, answers: [] }

    const view = sessionViewOf({ ...session, record })

    expect(view.payout_tally).toEqual({ correct: 2, total: 3, new_count: 1 })
  })

  test('held awards are absent before the session is live', () => {
    const view = sessionViewOf({ status: 'loading', deck_ids: [1], attempt: 1, decks: [] })

    expect(view.held_awards).toBeNull()
  })

  test('held awards read what the live record has earned', () => {
    const view = sessionViewOf(live({ queue: [1, 2, 3, 4, 5, 6], served: [1, 2, 3, 4, 5] }))

    expect(view.held_awards).toEqual({ pass_clips: [5], close_calls: 0, hot_streak: false })
  })

  test('the study view carries the session reads and the rating preview', () => {
    const state = studyState(live(), {}, ACTIVATED)

    const view = viewOf(state)

    expect(view.cards).toEqual(sessionViewOf(state.session).cards)
    expect(view.rating_preview).toEqual(previewOf(state))
  })
})

function reviewedOnce(prior) {
  return FIXED_SCHEDULER.next(prior, ACTIVATED, Rating.Good).card
}

function failedEntry(card_id, prior, review) {
  return { ...studyEntry(card_id, { rating: Rating.Good }), review, prior, save: 'failed' }
}

function enginePorts(cards, { save, stored, random = 0.25 } = {}) {
  return {
    api: {
      fetchBootstrap: vi.fn().mockResolvedValue({ decks: DECKS, cards }),
      fetchCards: vi.fn().mockResolvedValue(cards),
      saveReview: vi.fn(save ?? (() => Promise.resolve('saved'))),
      flushDeckReviews: vi.fn(),
      closeSession: vi.fn().mockResolvedValue(undefined)
    },
    storage: { read: vi.fn(() => stored), write: vi.fn(), clear: vi.fn() },
    clock: { now: () => ACTIVATED, after: vi.fn(() => () => undefined) },
    random: { next: () => random, uuid: () => 's1' },
    prefs: { ordering: () => 'sequential' },
    rewards: { enabled: () => false, award: vi.fn() },
    notices: { saveFailed: vi.fn(), loadFailed: vi.fn() },
    host: { exit: vi.fn() }
  }
}

async function opened(cards, options) {
  const ports = {
    ...enginePorts(cards, options),
    card: { fling: vi.fn() },
    sfx: vi.fn(),
    prompts: {}
  }
  const engine = createStudySession({ deck_ids: [1] }, ports)

  engine.open()
  await flushPromises()

  return engine
}

function grade(engine) {
  engine.dispatch({ type: 'intent', intent: { kind: 'grade', grade: Rating.Good } })
  engine.dispatch({ type: 'fling-landed' })
  engine.dispatch({ type: 'flip-in-done' })
}

describe('through the real engine', () => {
  test('a re-served failed save previews the same review the grade schedules', async () => {
    const prior = createEmptyCard(ACTIVATED)
    const landed = reviewedOnce(reviewedOnce(reviewedOnce(prior)))
    const card = { id: 1, deck_id: 1, review: landed }
    const engine = await opened([card], {
      stored: {
        version: 3,
        session_id: 's1',
        deck_ids: [1],
        queue: [1],
        sides: {},
        entries: [failedEntry(1, prior, landed)],
        closed: false,
        completed: false
      }
    })
    const previewed = previewOf(engine.getState())[Rating.Good].card.due.getTime()

    grade(engine)

    const graded = engine.getState().session.record.entries.find((e) => e.card_id === 1)
    expect(new Date(graded.review.due).getTime()).toBe(previewed)
  })

  test('a flip before a failed save does not carry over when the card comes back', async () => {
    const saves = [() => Promise.resolve('failed')]
    const cards = [1, 2, 3].map((id) => ({ id, deck_id: 1, review: null }))
    const engine = await opened(cards, {
      save: () => (saves.shift() ?? (() => Promise.resolve('saved')))(),
      random: 0
    })
    engine.dispatch({ type: 'intent', intent: { kind: 'start' } })

    engine.dispatch({ type: 'intent', intent: { kind: 'flip' } })
    expect(viewOf(engine.getState()).display_side).toBe('back')

    grade(engine)
    await flushPromises()
    grade(engine)

    expect(activeCardOf(engine.getState().session)?.id).toBe(1)
    expect(viewOf(engine.getState()).display_side).toBe('front')
  })
})
