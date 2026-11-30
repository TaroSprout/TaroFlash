import { describe, test, expect, vi } from 'vite-plus/test'
import { flushPromises } from '@vue/test-utils'
import { FSRS, Rating, createEmptyCard, generatorParameters } from 'ts-fsrs'
import { present, presentFrom } from '@/views/study-session/session-presenter'
import { ratingPreviewOf, sessionViewOf, viewOf } from '@/views/study-session/presenter-view'
import { previewGrades } from '@/views/study-session/session-grading'
import { indexDecks } from '@/views/study-session/deck-index'
import { createStudySession } from '@/views/study-session/session-engine'
import { createSessionPresenter } from '@/views/study-session/presenter-shell'
import { activeCardOf } from '@/views/study-session/session-progress'
import { reduce } from '@/views/study-session/study-session'
import { arrival, liveSession, studyEntry, studyResult } from '@tests/fixtures/study-session'

const ACTIVATED = new Date('2026-03-01T12:00:00Z')

const LATER = new Date('2026-03-04T12:00:00Z')

const DECKS = [{ id: 1, title: 'Deck', starting_side: 'front' }]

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

function arrived(state, session, event, at) {
  const { state: next, facts } = reduce(session, event)

  return { session: next, facts, state: present(state, arrival(next, { facts, at })).state }
}

function changed(state, session, at) {
  return present(state, arrival(session, { at })).state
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
    const state = presentFrom(live(), ACTIVATED)

    expect(state.preview_at).toEqual({ card_id: 1, at: ACTIVATED })
    expect(ratingPreviewOf(state)).toEqual(expectedPreview(1, ACTIVATED))
  })

  test('stays frozen while the same card stays active', () => {
    const initial = presentFrom(live(), ACTIVATED)

    const state = changed(initial, live(), LATER)

    expect(state.preview_at).toBe(initial.preview_at)
  })

  test('re-freezes when the next card becomes active', () => {
    const initial = presentFrom(live(), ACTIVATED)

    const state = changed(initial, live({ served: [1] }), LATER)

    expect(state.preview_at).toEqual({ card_id: 2, at: LATER })
    expect(ratingPreviewOf(state)).toEqual(expectedPreview(2, LATER))
  })

  test('re-freezes when a failed card is served again', () => {
    const session = withEntries([1, 2], [{ ...studyEntry(1), save: 'failed' }])
    const initial = presentFrom(session, ACTIVATED)

    const state = present(
      initial,
      arrival(session, { facts: [{ kind: 'card-served', card_id: 1 }], at: LATER })
    ).state

    expect(state.preview_at).toEqual({ card_id: 1, at: LATER })
  })

  test('re-freezes when stopping during a pending save moves the active card', () => {
    const entries = [
      { ...studyEntry(1), save: 'failed' },
      { ...studyEntry(2), save: 'pending' }
    ]
    const studying = withEntries([2, 1, 3], entries)
    const initial = presentFrom(studying, ACTIVATED)

    const { session, facts, state } = arrived(initial, studying, { type: 'stopped' }, LATER)

    expect(facts).toEqual([])
    expect(activeCardOf(session)?.id).toBe(3)
    expect(state.preview_at).toEqual({ card_id: 3, at: LATER })
  })

  test('re-freezes when dropping the active card while ending moves the active card', () => {
    const ending = withEntries([1, 2, 3], [{ ...studyEntry(3), save: 'pending' }], 'ending')
    const initial = presentFrom(ending, ACTIVATED)

    const { session, facts, state } = arrived(
      initial,
      ending,
      { type: 'card-removed', card_id: 1 },
      LATER
    )

    expect(facts).toEqual([{ kind: 'card-dropped', card_id: 1 }])
    expect(activeCardOf(session)?.id).toBe(2)
    expect(state.preview_at).toEqual({ card_id: 2, at: LATER })
  })

  test('clears when no card is active', () => {
    const initial = presentFrom(live(), ACTIVATED)

    const state = changed(initial, live({ served: [1, 2] }), LATER)

    expect(state.preview_at).toBeNull()
    expect(ratingPreviewOf(state)).toBeUndefined()
  })
})

describe('primed grade', () => {
  test('a primed grade reads back from the view until it is cleared', () => {
    const initial = presentFrom(live(), ACTIVATED)

    const primed = present(initial, { type: 'grade-primed', grade: Rating.Easy }).state
    const cleared = present(primed, { type: 'grade-primed', grade: null }).state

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

  test('the presenter view carries the session reads and the rating preview', () => {
    const state = presentFrom(live(), ACTIVATED)

    const view = viewOf(state)

    expect(view.cards).toEqual(sessionViewOf(state.session).cards)
    expect(view.rating_preview).toEqual(ratingPreviewOf(state))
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
    rewards: { award: vi.fn() },
    notices: { saveFailed: vi.fn(), loadFailed: vi.fn() },
    host: { exit: vi.fn() }
  }
}

async function presented(cards, options) {
  const ports = enginePorts(cards, options)
  const engine = createStudySession({ deck_ids: [1] }, ports)
  const presenter = createSessionPresenter(engine, {
    session: engine.dispatch,
    fling: vi.fn(),
    sfx: vi.fn(),
    rewarding: () => false,
    clock: ports.clock
  })

  engine.dispatch({ type: 'open' })
  await flushPromises()

  return { engine, presenter }
}

function grade(presenter, engine) {
  const card_id = activeCardOf(engine.getState()).id

  presenter.dispatch({ type: 'fling-started', card_id, grade: Rating.Good })
  presenter.dispatch({ type: 'fling-landed' })
  presenter.dispatch({ type: 'flip-in-done' })
}

describe('through the real engine', () => {
  test('a re-served failed save previews the same review the grade schedules', async () => {
    const prior = createEmptyCard(ACTIVATED)
    const landed = reviewedOnce(reviewedOnce(reviewedOnce(prior)))
    const card = { id: 1, deck_id: 1, review: landed }
    const { presenter, engine } = await presented([card], {
      stored: {
        version: 2,
        session_id: 's1',
        deck_ids: [1],
        queue: [1],
        sides: {},
        entries: [failedEntry(1, prior, landed)],
        closed: false,
        completed: false
      }
    })
    const previewed = ratingPreviewOf(presenter.getState())[Rating.Good].card.due.getTime()

    grade(presenter, engine)

    const graded = engine.getState().record.entries.find((e) => e.card_id === 1)
    expect(new Date(graded.review.due).getTime()).toBe(previewed)
  })

  test('a flip before a failed save does not carry over when the card comes back', async () => {
    const saves = [() => Promise.resolve('failed')]
    const cards = [1, 2, 3].map((id) => ({ id, deck_id: 1, review: null }))
    const { presenter, engine } = await presented(cards, {
      save: () => (saves.shift() ?? (() => Promise.resolve('saved')))(),
      random: 0
    })
    presenter.dispatch({ type: 'intent', intent: { kind: 'start' } })

    presenter.dispatch({ type: 'intent', intent: { kind: 'flip' } })
    expect(viewOf(presenter.getState()).display_side).toBe('back')

    grade(presenter, engine)
    await flushPromises()
    grade(presenter, engine)

    expect(activeCardOf(engine.getState())?.id).toBe(1)
    expect(viewOf(presenter.getState()).display_side).toBe('front')
  })
})
