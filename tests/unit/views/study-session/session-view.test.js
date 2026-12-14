import { describe, test, expect, vi } from 'vite-plus/test'
import { flushPromises } from '@vue/test-utils'
import { FSRS, Rating, createEmptyCard, generatorParameters } from 'ts-fsrs'
import { step } from '@/views/study-session/machine/session-machine'
import { sessionViewOf, viewOf } from '@/views/study-session/machine/session-view'
import { createStudySession } from '@/views/study-session/shell/session-engine'
import { activeCardOf } from '@/composables/study-session/session-progress'
import { snapshotOf } from '@/composables/study-session/session-snapshot'
import { drop, stop } from '@/composables/study-session/session-record'
import { startPowerUps } from '@shared/powerups'
import { POINTS_PER_PASS } from '@shared/rewards'
import { answerRound } from '@/composables/study-session/round'
import { roundLoot } from '@/composables/study-session/round-loot'
import {
  DISMISS_OFFER,
  PLAY_DRAW_AGAIN,
  chooseOffered,
  liveSession,
  offerRolled,
  studyEntry,
  studyState,
  testRound,
  withDealt,
  withHand,
  withRound
} from '@tests/fixtures/study-session'

const ACTIVATED = new Date('2026-03-01T12:00:00Z')

const LATER = new Date('2026-03-04T12:00:00Z')

const DECKS = [{ id: 1, title: 'Deck', starting_side: 'front' }]

const FIXED_SCHEDULER = new FSRS(generatorParameters({ enable_fuzz: false }))

function live({ queue = [1, 2], served = [] } = {}) {
  const entries = served.map((card_id) => studyEntry(card_id))
  const unplayed = liveSession({ queue, entries, decks: DECKS })
  const round = served.reduce(
    (running, card_id) => answerRound(running, { card_id, passed: true }).round,
    unplayed.record.round
  )
  const cards = new Map(queue.map((id) => [id, { id, deck_id: 1, review: null }]))

  return { ...unplayed, record: { ...unplayed.record, round }, cards }
}

function finished(options) {
  const session = live(options)

  return { ...session, record: stop(session.record).record }
}

function send(state, event, at) {
  return step(state, event, { at, powerups: { equipped: [], charges: {} } }).state
}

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

  test('drops the departing card once it lands', () => {
    const view = viewOf(send(flying(), { type: 'fling-landed' }, LATER))

    expect(view.departing).toBeNull()
    expect(view.display_side).toBe('front')
  })
})

describe('while the card steps aside for an offer', () => {
  function stowed() {
    const initial = studyState(withHand(live({ queue: [1, 2, 3, 4, 5] })), {}, ACTIVATED)
    const played = send(initial, PLAY_DRAW_AGAIN, ACTIVATED)

    return send(played, offerRolled(), ACTIVATED)
  }

  function returning(closing = DISMISS_OFFER) {
    return send(stowed(), closing, ACTIVATED)
  }

  function turningUp(closing) {
    return send(returning(closing), { type: 'card-returned' }, ACTIVATED)
  }

  function settled() {
    return send(turningUp(), { type: 'flip-in-done' }, ACTIVATED)
  }

  test.each([
    ['stowed', stowed, { card_away: true, display_side: 'cover' }],
    ['returning', returning, { card_away: true, display_side: 'cover' }],
    ['turning-up', turningUp, { card_away: true, display_side: 'front' }],
    ['idle', settled, { card_away: false, display_side: 'front' }]
  ])('a %s card stays on stage over the next one', (phase, stateOf, expected) => {
    const state = stateOf()
    const view = viewOf(state)

    expect(state.ui.handoff.phase).toBe(phase)
    expect(view).toMatchObject({ ...expected, handing_off: false, preview_side: 'cover' })
    expect(view.active_card.id).toBe(1)
    expect(view.preview_card.id).toBe(2)
  })

  test('a chosen card returns on its cover and turns to its face', () => {
    const coming = viewOf(returning(chooseOffered(3)))
    const turning = viewOf(turningUp(chooseOffered(3)))

    expect(coming).toMatchObject({ active_card: { id: 3 }, display_side: 'cover' })
    expect(turning).toMatchObject({ active_card: { id: 3 }, display_side: 'front' })
    expect(coming.preview_card.id).toBe(2)
    expect(turning.preview_card.id).toBe(2)
  })

  test('a card in flight is not away', () => {
    const initial = studyState(live(), {}, ACTIVATED)
    const flying = send(
      initial,
      { type: 'intent', intent: { kind: 'grade', grade: Rating.Good } },
      ACTIVATED
    )

    expect(viewOf(initial).card_away).toBe(false)
    expect(viewOf(flying).card_away).toBe(false)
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
      can_start: false,
      loading: true
    })
  })

  test('a live cover is ready to start', () => {
    const session = { ...live(), record: { ...live().record, phase: 'cover' } }

    const view = sessionViewOf(session)

    expect(view.can_start).toBe(true)
    expect(view.loading).toBe(false)
  })

  test('the active card is the queue entry past the served cards', () => {
    const view = sessionViewOf(live({ served: [1] }))

    expect(view.active_card).toBe(view.cards[1])
  })

  test('the session score is absent before the session is live', () => {
    const view = sessionViewOf({ status: 'loading', deck_ids: [1], attempt: 1, decks: [] })

    expect(view.session_score).toBeNull()
    expect(view.round_outcome).toBeNull()
  })

  test('the session score reads what the live record has earned', () => {
    const view = sessionViewOf(live({ queue: [1, 2, 3, 4, 5, 6], served: [1, 2, 3, 4, 5] }))

    expect(view.session_score).toEqual({ points: 5 * POINTS_PER_PASS, fortune: 1 })
  })

  test('the hand left is absent before the session is live', () => {
    const view = sessionViewOf({ status: 'loading', deck_ids: [1], attempt: 1, decks: [] })

    expect(view.hand_left).toBeNull()
  })

  test('the hand left counts down from the dealt hand as cards are answered', () => {
    const view = sessionViewOf(live({ queue: [1, 2, 3], served: [1] }))

    expect(view.hand_left).toEqual({ left: 2, size: 3 })
  })

  test('a card removed from the hand no longer counts toward what is left', () => {
    const session = live({ queue: [1, 2, 3] })
    const record = drop(session.record, 2).record

    expect(sessionViewOf({ ...session, record }).hand_left).toEqual({ left: 2, size: 2 })
  })

  test('the round outcome is absent while the round is still being studied', () => {
    const view = sessionViewOf(live({ queue: [1, 2], served: [1] }))

    expect(view.round_outcome).toBeNull()
  })

  test('the outcome bonuses list the clear, then the ladder step, of the finished score', () => {
    const view = sessionViewOf(
      finished({ queue: [1, 2, 3, 4, 5, 6, 7], served: [1, 2, 3, 4, 5, 6] })
    )

    expect(view.round_outcome.bonuses).toEqual([
      { key: 'study.round_cleared', clips: 10 },
      { key: 'study.score_ladder', clips: 10, reach: 1.5 }
    ])
  })

  test('the outcome loot is the seeded roll of the finished record', () => {
    const session = finished({ queue: [1, 2, 3, 4, 5, 6, 7], served: [1, 2, 3, 4, 5, 6] })

    const view = sessionViewOf(session)

    const { session_id, round } = session.record

    expect(view.round_outcome.loot).toHaveLength(1)
    expect(view.round_outcome.loot).toEqual(roundLoot(session_id, round, round.ending))
  })

  test('the outcome loot is empty for a round short of its target', () => {
    const view = sessionViewOf(finished({ queue: [1, 2, 3] }))

    expect(view.round_outcome.loot).toEqual([])
  })

  test('the study view carries the session reads', () => {
    const state = studyState(live(), {}, ACTIVATED)

    const view = viewOf(state)

    expect(view.cards).toEqual(sessionViewOf(state.session).cards)
  })
})

function reviewedOnce(prior) {
  return FIXED_SCHEDULER.next(prior, ACTIVATED, Rating.Good).card
}

function failedEntry(card_id, prior, review) {
  return { ...studyEntry(card_id, { rating: Rating.Good }), review, prior, save: 'failed' }
}

function enginePorts(
  cards,
  { save, stored, random = 0.25, loadout, run = { stage: 1, tier: 0, moons: [], rounds: [] } } = {}
) {
  return {
    api: {
      fetchBootstrap: vi.fn().mockResolvedValue({ decks: DECKS, cards, top_up: [], run }),
      fetchCards: vi.fn().mockResolvedValue(cards),
      saveReview: vi.fn(save ?? (() => Promise.resolve('saved'))),
      flushDeckReviews: vi.fn(),
      closeSession: vi.fn().mockResolvedValue(undefined),
      recordRound: vi.fn().mockResolvedValue(undefined)
    },
    storage: { read: vi.fn(() => stored), write: vi.fn(), clear: vi.fn() },
    clock: { now: () => ACTIVATED, after: vi.fn(() => () => undefined) },
    random: { next: () => random, uuid: () => 's1' },
    rewards: {
      powerUps: () => ({ equipped: loadout ?? [], charges: {} }),
      settled: () => Promise.resolve(),
      award: vi.fn(),
      spend: vi.fn(),
      grant: vi.fn()
    },
    notices: { saveFailed: vi.fn(), loadFailed: vi.fn() },
    host: { exit: vi.fn() }
  }
}

async function opened(cards, options) {
  const ports = {
    ...enginePorts(cards, options),
    card: { fling: vi.fn() },
    score: { play: vi.fn() },
    covers: { warm: vi.fn() },
    sfx: vi.fn(),
    prompts: {}
  }
  const engine = createStudySession({ deck_ids: [1] }, ports)

  engine.open()
  await flushPromises()

  return engine
}

function dealIn(engine) {
  engine.dispatch({ type: 'deal-in-done' })
  engine.dispatch({ type: 'flip-in-done' })
}

function grade(engine) {
  engine.dispatch({ type: 'intent', intent: { kind: 'grade', grade: Rating.Good } })
  engine.dispatch({ type: 'fling-landed' })
  engine.dispatch({ type: 'flip-in-done' })
}

describe('through the real engine', () => {
  test('a restored failed save is not served again', async () => {
    const prior = createEmptyCard(ACTIVATED)
    const landed = reviewedOnce(prior)
    const cards = [
      { id: 1, deck_id: 1, review: landed },
      { id: 2, deck_id: 1, review: null }
    ]
    const engine = await opened(cards, {
      stored: {
        version: 11,
        round: testRound(),
        session_id: 's1',
        deck_ids: [1],
        queue: [1, 2],
        sides: {},
        entries: [failedEntry(1, prior, landed)],
        closed: false,
        completed: false
      }
    })

    expect(activeCardOf(engine.getState().session)?.id).toBe(2)

    dealIn(engine)
    grade(engine)

    expect(activeCardOf(engine.getState().session)).toBeUndefined()
  })

  test('a card whose save failed is not served again', async () => {
    const saves = [() => Promise.resolve('failed')]
    const cards = [1, 2, 3].map((id) => ({ id, deck_id: 1, review: null }))
    const engine = await opened(cards, {
      save: () => (saves.shift() ?? (() => Promise.resolve('saved')))()
    })
    engine.dispatch({ type: 'intent', intent: { kind: 'deal' } })
    engine.dispatch({ type: 'intent', intent: { kind: 'start' } })
    dealIn(engine)

    grade(engine)
    await flushPromises()
    grade(engine)

    expect(activeCardOf(engine.getState().session)?.id).toBe(3)

    grade(engine)

    expect(activeCardOf(engine.getState().session)).toBeUndefined()
  })
})

describe('session loadout', () => {
  test('is empty before the session starts', async () => {
    const cards = [1, 2].map((id) => ({ id, deck_id: 1, review: null }))
    const engine = await opened(cards, { loadout: ['beginners_luck', 'steady_hand'] })

    expect(viewOf(engine.getState()).session_loadout).toEqual([])
  })

  test('reads the loadout the session started with, in slot order', async () => {
    const cards = [1, 2].map((id) => ({ id, deck_id: 1, review: null }))
    const engine = await opened(cards, { loadout: ['beginners_luck', 'steady_hand'] })

    engine.dispatch({ type: 'intent', intent: { kind: 'deal' } })
    engine.dispatch({ type: 'intent', intent: { kind: 'start' } })

    expect(viewOf(engine.getState()).session_loadout).toEqual(['beginners_luck', 'steady_hand'])
  })
})

describe('round target', () => {
  test('is null before the session is live, then the target the session was dealt', async () => {
    const engine = await opened([1, 2].map((id) => ({ id, deck_id: 1, review: null })))
    const { session } = engine.getState()

    expect(sessionViewOf({ status: 'loading', decks: [] }).round_target).toBeNull()
    expect(viewOf(engine.getState()).round_target).toEqual(expect.any(Number))
    expect(viewOf(engine.getState()).round_target).toBe(session.record.round.target)
  })
})

describe('run climb', () => {
  const run = {
    stage: 3,
    tier: 0,
    moons: [],
    rounds: [
      { stage: 1, score: 120, target: 100 },
      { stage: 2, score: 250, target: 200 }
    ]
  }

  test('is an empty climb before the session is live', () => {
    const view = sessionViewOf({ status: 'released' })

    expect(view.run_climb).toEqual({ stage: 1, rounds: [] })
    expect(view.run_loaded).toBe(false)
  })

  test("carries the run's stage and finished rounds onto the live session", async () => {
    const engine = await opened([{ id: 1, deck_id: 1, review: null }], { run })

    expect(viewOf(engine.getState()).run_climb).toEqual({ stage: 3, rounds: run.rounds })
    expect(viewOf(engine.getState()).run_loaded).toBe(true)
  })

  test('carries the climb onto a resumed session', async () => {
    const cards = [{ id: 1, deck_id: 1, review: null }]
    const fresh = await opened(cards)
    const stored = snapshotOf(fresh.getState().session.record)

    const engine = await opened(cards, { run, stored })

    expect(engine.getState().session.record.phase).toBe('studying')
    expect(viewOf(engine.getState()).run_climb).toEqual({ stage: 3, rounds: run.rounds })
  })
})

describe('arrival preview', () => {
  const intent = (kind, rest = {}) => ({ type: 'intent', intent: { kind, ...rest } })

  function studying(record = (session) => session.record) {
    const session = live({ queue: [1, 2, 3] })

    return studyState({ ...session, record: record(session) }, {}, ACTIVATED)
  }

  test("previews the active card's pass while studying", () => {
    expect(viewOf(studying()).arrival_preview).toEqual({
      card_id: 1,
      points: POINTS_PER_PASS,
      firings: []
    })
  })

  test.each(['cover', 'summary'])('is absent on the %s', (phase) => {
    const session = liveSession({ phase, queue: [1, 2] })

    expect(sessionViewOf(session).arrival_preview).toBeNull()
  })

  test('is absent before the session is live', () => {
    expect(sessionViewOf({ status: 'loading', decks: [] }).arrival_preview).toBeNull()
  })

  test('is absent for an active card with nothing dealt', () => {
    const state = studying((session) => withRound(session.record, { dealt: {} }))

    expect(viewOf(state).arrival_preview).toBeNull()
  })

  test('previews exactly the points and firings the pass then banks', () => {
    const state = studying((session) =>
      withRound(withDealt(session.record, 1, { is_new: true, risk: 0.5 }), {
        powerups: startPowerUps(['beginners_luck'], {})
      })
    )
    const preview = viewOf(state).arrival_preview

    const graded = send(state, intent('grade', { grade: Rating.Good }), LATER)
    const { score } = graded.session.record.round

    expect(score.points).toBeCloseTo(preview.points)
    expect(preview.firings).toEqual([{ key: 'beginners_luck', fortune: 0.1, points: 0 }])
    expect(score.fortune).toBeCloseTo(1 + 0.1)
  })

  test('moves to the card a Swap serves', () => {
    const state = studying((session) =>
      withRound(withDealt(session.record, 3, { risk: 0.25 }), {
        score: { ...session.record.round.score, fortune: 1.2 },
        powerups: startPowerUps([], { draw_again: 1 })
      })
    )
    const played = send(
      state,
      intent('power-up', { act: { kind: 'play', key: 'draw_again' } }),
      ACTIVATED
    )
    const dealt = { type: 'power-up-rolled', key: 'draw_again', card_id: 1, rolls: [0, 0, 0] }
    const offered = send(played, dealt, ACTIVATED)

    const swapped = send(
      offered,
      intent('power-up', { act: { kind: 'choose', option: 3 } }),
      ACTIVATED
    )

    expect(viewOf(state).arrival_preview.card_id).toBe(1)
    expect(viewOf(swapped).arrival_preview).toEqual({
      card_id: 3,
      points: 1.25 * POINTS_PER_PASS,
      firings: []
    })
  })
})

describe('the studying pouch', () => {
  function studying(powerups = null) {
    const session = live({ queue: [1, 2, 3] })
    const record = powerups ? withRound(session.record, { powerups }) : session.record

    return studyState({ ...session, record }, {}, ACTIVATED)
  }

  test('is open once toggled while studying', () => {
    const toggle = { type: 'intent', intent: { kind: 'toggle-pouch' } }
    const opened = send(studying(), toggle, ACTIVATED)

    expect(viewOf(studying()).pouch_open).toBe(false)
    expect(viewOf(opened).pouch_open).toBe(true)
  })

  test('marks each hand power-up playable from the live hand', () => {
    const powerups = startPowerUps([], { draw_again: 1 })

    expect(viewOf(studying(powerups)).hand_playable).toEqual({ draw_again: true })
    expect(viewOf(studying()).hand_playable).toEqual({ draw_again: false })
  })
})
