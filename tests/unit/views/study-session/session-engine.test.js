import { describe, test, expect, vi } from 'vite-plus/test'
import { flushPromises } from '@vue/test-utils'
import { Rating } from 'ts-fsrs'
import { passPoints } from '@shared/rewards'
import { createStudySession } from '@/views/study-session/shell/session-engine'
import { SUMMARY_HOLD_MS } from '@/composables/study-session/session-record'
import { activeId, isServing } from '@/composables/study-session/session-progress'
import { bankingScore, studyEntry, testRound } from '@tests/fixtures/study-session'
import { callsWith } from '@tests/helpers/spies'

const { transitions } = vi.hoisted(() => ({ transitions: { heard: null } }))

vi.mock('@/composables/study-session/study-session', async (importOriginal) => {
  const actual = await importOriginal()

  function reduceAll(state, events) {
    const next = actual.reduceAll(state, events)
    const heard = next.state !== state || next.facts.length > 0

    if (heard) transitions.heard?.push({ before: state, after: next.state, facts: next.facts })

    return next
  }

  return { ...actual, reduceAll }
})

const NOW = new Date('2026-03-01T12:00:00Z')

const SESSION_ID = '33333333-0000-4000-8000-000000000000'

const DECKS = [{ id: 1, title: 'Deck' }]

function card(id, overrides = {}) {
  return { id, deck_id: 1, front_text: `front ${id}`, review: null, ...overrides }
}

function snapshot({ score, target, dealt, powerups, ...overrides } = {}) {
  return {
    version: 11,
    round: testRound({ score, target, dealt, powerups }),
    session_id: 'sess-1',
    deck_ids: ['1'],
    queue: [],
    entries: [],
    sides: {},
    closed: false,
    completed: false,
    ...overrides
  }
}

function fakePorts({
  cards = [card(1), card(2)],
  stored,
  loadout = [],
  charges = {},
  pending = false
} = {}) {
  const timers = []
  const inventory = { loadout: pending ? null : loadout }
  const settled = new Promise((resolve) => {
    inventory.settle = (next) => {
      inventory.loadout = next
      resolve()
    }
  })
  const prompts = {
    confirmDelete: vi.fn().mockResolvedValue(true),
    pickMoveTarget: vi.fn().mockResolvedValue({ deck_id: 9 })
  }

  return {
    timers,
    settleLoadout: inventory.settle,
    ports: {
      api: {
        fetchBootstrap: vi.fn().mockResolvedValue({
          decks: DECKS,
          cards,
          top_up: [],
          run: { stage: 1, tier: 0, moons: [], rounds: [] }
        }),
        fetchCards: vi.fn().mockResolvedValue([]),
        saveReview: vi.fn().mockResolvedValue('saved'),
        flushDeckReviews: vi.fn(),
        closeSession: vi.fn().mockResolvedValue(undefined),
        recordRound: vi.fn().mockResolvedValue(undefined),
        saveCard: vi.fn().mockResolvedValue(undefined),
        deleteCards: vi.fn().mockResolvedValue(undefined)
      },
      storage: { read: vi.fn(() => stored), write: vi.fn(), clear: vi.fn() },
      clock: {
        now: vi.fn(() => NOW),
        after: vi.fn((ms, fn) => {
          const timer = { ms, fn, cancelled: false }
          timers.push(timer)

          return () => (timer.cancelled = true)
        })
      },
      random: { next: vi.fn(() => 0.25), uuid: vi.fn(() => SESSION_ID) },
      rewards: {
        powerUps: vi.fn(() =>
          inventory.loadout === null ? null : { equipped: inventory.loadout, charges }
        ),
        settled: vi.fn(() => (pending ? settled : Promise.resolve())),
        award: vi.fn(),
        spend: vi.fn(),
        grant: vi.fn()
      },
      notices: {
        saveFailed: vi.fn(),
        loadFailed: vi.fn(),
        cardSaveFailed: vi.fn(),
        deleteFailed: vi.fn()
      },
      host: { exit: vi.fn() },
      card: { fling: vi.fn() },
      score: { play: vi.fn() },
      covers: { warm: vi.fn() },
      sfx: vi.fn(),
      prompts
    }
  }
}

function makeEngine({ deck_ids = ['1'], ...options } = {}) {
  const { ports, timers, settleLoadout } = fakePorts(options)
  const engine = createStudySession({ deck_ids }, ports)

  return { engine, ports, timers, settleLoadout }
}

async function openEngine(made) {
  made.engine.open()
  await flushPromises()

  return made
}

function openedEngine(options) {
  const made = makeEngine(options)

  return openEngine(made)
}

async function studyingEngine(options) {
  const made = await openedEngine(options)
  intend(made.engine, { kind: 'deal' })
  intend(made.engine, { kind: 'start' })
  dealtIn(made.engine)

  return made
}

function dealtIn(engine) {
  engine.dispatch({ type: 'deal-in-done' })
  engine.dispatch({ type: 'flip-in-done' })
}

function intend(engine, intent) {
  engine.dispatch({ type: 'intent', intent })
}

function sessionOf(engine) {
  return engine.getState().session
}

function recordOf(engine) {
  return sessionOf(engine).record
}

function fling(engine, rating = Rating.Good) {
  intend(engine, { kind: 'grade', grade: rating })
}

function grade(engine, rating = Rating.Good) {
  fling(engine, rating)
  engine.dispatch({ type: 'fling-landed' })

  engine.dispatch({ type: 'flip-in-done' })
}

describe('opening', () => {
  test('reads the stored snapshot and fetches the bootstrap for the deck ids', () => {
    const { engine, ports } = makeEngine({ deck_ids: ['1', '2'] })

    engine.open()

    expect(ports.storage.read).toHaveBeenCalledOnce()
    expect(ports.api.fetchBootstrap).toHaveBeenCalledExactlyOnceWith(['1', '2'])
    expect(sessionOf(engine).status).toBe('loading')
  })

  test('seeds the bootstrap cards on the cover, under a minted id', async () => {
    const { engine } = await openedEngine()

    expect(sessionOf(engine).status).toBe('live')
    expect(recordOf(engine)).toMatchObject({ session_id: SESSION_ID, queue: [1, 2] })
    expect(recordOf(engine).phase).toBe('cover')
  })

  test('dates never-reviewed cards at the clock', async () => {
    const { engine } = await openedEngine()

    expect(sessionOf(engine).cards.get(1).review.due).toEqual(NOW)
  })

  test('persists the seeded record', async () => {
    const { engine, ports } = await openedEngine()

    expect(ports.storage.write).toHaveBeenLastCalledWith(
      expect.objectContaining({ session_id: recordOf(engine).session_id })
    )
  })

  test('fetches nothing and exits when there are no decks to study', async () => {
    const { engine, ports } = makeEngine({ deck_ids: [] })

    engine.open()
    await flushPromises()

    expect(ports.api.fetchBootstrap).not.toHaveBeenCalled()
    expect(ports.host.exit).toHaveBeenCalledOnce()
    expect(sessionOf(engine).status).toBe('released')
  })

  test('opens only once', async () => {
    const { engine, ports } = await openedEngine()

    engine.open()
    await flushPromises()

    expect(ports.api.fetchBootstrap).toHaveBeenCalledOnce()
  })
})

describe('a failed load', () => {
  test('lands on load-failed and shows the load notice', async () => {
    const { engine, ports } = makeEngine()
    ports.api.fetchBootstrap.mockRejectedValueOnce(new Error('offline'))

    engine.open()
    await flushPromises()

    expect(sessionOf(engine).status).toBe('load-failed')
    expect(ports.notices.loadFailed).toHaveBeenCalledOnce()
  })

  test("the notice's retry loads again under a new attempt", async () => {
    const { engine, ports } = makeEngine()
    ports.api.fetchBootstrap.mockRejectedValueOnce(new Error('offline'))
    engine.open()
    await flushPromises()
    const [retry] = ports.notices.loadFailed.mock.calls[0]

    retry()
    await flushPromises()

    expect(ports.api.fetchBootstrap).toHaveBeenCalledTimes(2)
    expect(sessionOf(engine).status).toBe('live')
  })

  test('a failed bootstrap fetches no cards even with a snapshot to resume', async () => {
    const { engine, ports } = makeEngine({ stored: snapshot({ queue: [10] }) })
    ports.api.fetchBootstrap.mockRejectedValueOnce(new Error('offline'))

    engine.open()
    await flushPromises()

    expect(ports.api.fetchCards).not.toHaveBeenCalled()
  })
})

describe('a refresh-resume', () => {
  test('fetches every snapshot card id — including already-reviewed ones', async () => {
    const stored = snapshot({ queue: [10, 11, 12, 13], entries: [studyEntry(10), studyEntry(12)] })

    const { ports } = await openedEngine({ stored })

    expect(ports.api.fetchCards).toHaveBeenCalledExactlyOnceWith(['10', '11', '12', '13'])
  })

  test('restores the fetched cards in their stored order, resuming studying', async () => {
    const stored = snapshot({ queue: [10, 11, 12], entries: [studyEntry(10), studyEntry(11)] })
    const { engine, ports } = makeEngine({ stored })
    ports.api.fetchCards.mockResolvedValue([card('10'), card('11'), card('12')])

    engine.open()
    await flushPromises()

    expect(recordOf(engine)).toMatchObject({
      session_id: 'sess-1',
      phase: 'studying',
      queue: ['10', '11', '12']
    })
  })

  test('fetches nothing by id when the snapshot queue is empty', async () => {
    const { engine, ports } = await openedEngine({
      stored: snapshot({ queue: [], completed: true, score: bankingScore() })
    })

    expect(ports.api.fetchCards).not.toHaveBeenCalled()
    expect(sessionOf(engine).status).toBe('live')
  })

  test('resuming a completed snapshot that banks no clips lands on its payout', async () => {
    const { engine, ports } = await openedEngine({
      stored: snapshot({ queue: [], completed: true })
    })

    expect(sessionOf(engine).record.phase).toBe('summary')
    expect(ports.host.exit).not.toHaveBeenCalled()
  })

  test('a failed card fetch lands on load-failed', async () => {
    const { engine, ports } = makeEngine({ stored: snapshot({ queue: [10] }) })
    ports.api.fetchCards.mockRejectedValueOnce(new Error('offline'))

    engine.open()
    await flushPromises()

    expect(sessionOf(engine).status).toBe('load-failed')
  })

  test('clears a snapshot of other decks and seeds fresh', async () => {
    const stored = snapshot({ deck_ids: ['1', '2'], queue: [10] })

    const { engine, ports } = await openedEngine({ deck_ids: ['1', '3'], stored })

    expect(ports.storage.clear).toHaveBeenCalledOnce()
    expect(ports.api.fetchCards).not.toHaveBeenCalled()
    expect(recordOf(engine).session_id).toBe(SESSION_ID)
  })
})

describe('grading', () => {
  test('schedules the active card at the clock and saves it', async () => {
    const { engine, ports } = await studyingEngine()

    grade(engine)

    expect(ports.clock.now).toHaveBeenCalled()
    expect(ports.api.saveReview).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ card_id: 1, deck_id: 1, session_id: SESSION_ID })
    )
    expect(recordOf(engine).entries[0]).toMatchObject({ card_id: 1, save: 'pending' })
  })

  test('a confirmed save settles the entry as saved without rolling', async () => {
    const { engine, ports } = await studyingEngine()
    ports.random.next.mockClear()

    grade(engine)
    await flushPromises()

    expect(recordOf(engine).entries[0].save).toBe('saved')
    expect(ports.random.next).not.toHaveBeenCalled()
  })

  test('a failed save shows the save notice and leaves the card served', async () => {
    const { engine, ports } = await studyingEngine()
    ports.api.saveReview.mockResolvedValueOnce('failed')
    ports.random.next.mockClear()
    const queue = recordOf(engine).queue

    grade(engine)
    await flushPromises()

    expect(ports.random.next).not.toHaveBeenCalled()
    expect(ports.notices.saveFailed).toHaveBeenCalledOnce()
    expect(recordOf(engine).entries[0]).toMatchObject({ card_id: 1, save: 'failed' })
    expect(recordOf(engine).queue).toEqual(queue)
  })

  test('a grade with no active card changes nothing', async () => {
    const { engine, ports } = await studyingEngine({ cards: [card(1)] })
    ports.api.saveReview.mockReturnValue(new Promise(() => {}))
    grade(engine)
    ports.card.fling.mockClear()
    ports.api.saveReview.mockClear()
    const before = engine.getState()

    intend(engine, { kind: 'grade', grade: Rating.Good })

    expect(engine.getState()).toBe(before)
    expect(ports.card.fling).not.toHaveBeenCalled()
    expect(ports.api.saveReview).not.toHaveBeenCalled()
  })

  test('a grade intent flings the active card through the card port', async () => {
    const { engine, ports } = await studyingEngine()

    intend(engine, { kind: 'grade', grade: Rating.Hard })

    expect(ports.card.fling).toHaveBeenCalledExactlyOnceWith(Rating.Hard)
  })
})

describe('cash out', () => {
  async function paidOut() {
    const made = await studyingEngine()
    grade(made.engine)
    made.engine.dispatch({ type: 'score-banked' })
    await flushPromises()
    intend(made.engine, { kind: 'leave' })
    await flushPromises()

    return made
  }

  test('loads the next round in place, clearing the snapshot without exiting', async () => {
    const { engine, ports } = await paidOut()
    ports.api.fetchBootstrap.mockClear()
    ports.random.uuid.mockReturnValue('next-session')

    intend(engine, { kind: 'cash-out' })

    expect(sessionOf(engine).status).toBe('loading')
    expect(ports.storage.clear).toHaveBeenCalledOnce()

    await flushPromises()

    expect(ports.api.fetchBootstrap).toHaveBeenCalledExactlyOnceWith(['1'])
    expect(recordOf(engine)).toMatchObject({ session_id: 'next-session', phase: 'cover' })
    expect(engine.getState().ui.position).toEqual({
      phase: 'study',
      stage: 'cover',
      overlay: null
    })
    expect(ports.host.exit).not.toHaveBeenCalled()
  })

  test('exits without closing the next session when the next hand is empty', async () => {
    const { engine, ports } = await paidOut()
    const run = { stage: 1, tier: 0, moons: [], rounds: [] }
    ports.api.closeSession.mockClear()
    ports.api.fetchBootstrap.mockResolvedValue({ decks: DECKS, cards: [], top_up: [], run })

    intend(engine, { kind: 'cash-out' })
    await flushPromises()

    expect(sessionOf(engine).status).toBe('released')
    expect(ports.host.exit).toHaveBeenCalledOnce()
    expect(ports.api.closeSession).not.toHaveBeenCalled()
  })

  test('fetches the next round only after the round is recorded', async () => {
    const { engine, ports } = await studyingEngine()
    let record
    ports.api.recordRound.mockReturnValue(new Promise((resolve) => (record = resolve)))
    grade(engine)
    engine.dispatch({ type: 'score-banked' })
    await flushPromises()
    intend(engine, { kind: 'leave' })
    await flushPromises()
    ports.api.fetchBootstrap.mockClear()

    intend(engine, { kind: 'cash-out' })
    await flushPromises()

    expect(ports.api.fetchBootstrap).not.toHaveBeenCalled()

    record()
    await flushPromises()

    expect(ports.api.fetchBootstrap).toHaveBeenCalledOnce()
  })

  test('is ignored before the summary', async () => {
    const { engine, ports } = await studyingEngine()
    const before = engine.getState()

    intend(engine, { kind: 'cash-out' })

    expect(engine.getState()).toBe(before)
    expect(ports.storage.clear).not.toHaveBeenCalled()
  })
})

describe('leave', () => {
  test('with a save in flight holds, then lands on the summary once the hold expires', async () => {
    const { engine, ports, timers } = await studyingEngine()
    ports.api.saveReview.mockReturnValue(new Promise(() => {}))
    grade(engine)

    intend(engine, { kind: 'leave' })

    expect(recordOf(engine).phase).toBe('ending')
    expect(timers.map((timer) => timer.ms)).toEqual([SUMMARY_HOLD_MS])

    timers[0].fn()

    expect(recordOf(engine).phase).toBe('summary')
  })

  test('after a saved grade flushes the decks and closes the session', async () => {
    const { engine, ports } = await studyingEngine()
    grade(engine)
    await flushPromises()

    intend(engine, { kind: 'leave' })
    await flushPromises()

    expect(recordOf(engine).phase).toBe('summary')
    expect(ports.api.flushDeckReviews).toHaveBeenCalledExactlyOnceWith(['1'])
    expect(ports.api.closeSession).toHaveBeenCalledExactlyOnceWith(SESSION_ID)
    expect(recordOf(engine).closed).toBe(true)
    expect(ports.host.exit).not.toHaveBeenCalled()
  })

  test('a failed close leaves the record unclosed', async () => {
    const { engine, ports } = await studyingEngine()
    ports.api.closeSession.mockRejectedValueOnce(new Error('offline'))
    grade(engine)
    await flushPromises()

    intend(engine, { kind: 'leave' })
    await flushPromises()

    expect(recordOf(engine).closed).toBe(false)
  })

  test('with nothing graded releases the session', async () => {
    const { engine, ports } = await studyingEngine()

    intend(engine, { kind: 'leave' })

    expect(sessionOf(engine).status).toBe('released')
    expect(ports.host.exit).toHaveBeenCalledOnce()
  })
})

describe('card content', () => {
  const DELETE_ACTIVE = { kind: 'delete-cards', target: { kind: 'active' } }

  function editFront(engine, text) {
    intend(engine, { kind: 'edit' })
    intend(engine, { kind: 'edit-face', side: 'front', text })
  }

  test('a save writes the card through the api port, saving until it settles', async () => {
    const { engine, ports } = await studyingEngine()
    const card = sessionOf(engine).cards.get(1)

    editFront(engine, 'Edited')

    expect(ports.api.saveCard).toHaveBeenCalledExactlyOnceWith(card, { front_text: 'Edited' })
    expect(sessionOf(engine).saving).toBe(true)

    await flushPromises()

    expect(sessionOf(engine).saving).toBe(false)
    expect(sessionOf(engine).cards.get(1).front_text).toBe('Edited')
  })

  test('a failed save keeps the card and notifies through the notices port', async () => {
    const { engine, ports } = await studyingEngine()
    ports.api.saveCard.mockRejectedValueOnce(new Error('offline'))

    editFront(engine, 'Edited')
    await flushPromises()

    expect(sessionOf(engine).saving).toBe(false)
    expect(sessionOf(engine).cards.get(1).front_text).toBe('front 1')
    expect(ports.notices.cardSaveFailed).toHaveBeenCalledOnce()
  })

  test('a save that fails after the engine is disposed still notifies', async () => {
    const { engine, ports } = await studyingEngine()
    ports.api.saveCard.mockRejectedValueOnce(new Error('offline'))

    editFront(engine, 'Edited')
    engine.dispose()
    await flushPromises()

    expect(ports.notices.cardSaveFailed).toHaveBeenCalledOnce()
  })

  test('a confirmed delete writes through the api port and drops the cards once it settles', async () => {
    const { engine, ports } = await studyingEngine()
    const card = sessionOf(engine).cards.get(1)
    let settle
    ports.api.deleteCards.mockReturnValueOnce(new Promise((resolve) => (settle = resolve)))

    intend(engine, DELETE_ACTIVE)
    await flushPromises()

    expect(ports.prompts.confirmDelete).toHaveBeenCalledExactlyOnceWith(1)
    expect(ports.api.deleteCards).toHaveBeenCalledExactlyOnceWith([card])
    expect(recordOf(engine).queue).toEqual([1, 2])

    settle()
    await flushPromises()

    expect(recordOf(engine).queue).toEqual([2])
  })

  test('a failed delete keeps the cards and notifies through the notices port', async () => {
    const { engine, ports } = await studyingEngine()
    ports.api.deleteCards.mockRejectedValueOnce(new Error('offline'))

    intend(engine, DELETE_ACTIVE)
    await flushPromises()

    expect(recordOf(engine).queue).toEqual([1, 2])
    expect(ports.notices.deleteFailed).toHaveBeenCalledOnce()
  })

  test('a card moved to another deck drops out of the queue', async () => {
    const { engine } = await studyingEngine()

    intend(engine, { kind: 'move-cards', target: { kind: 'active' } })
    await flushPromises()

    expect(recordOf(engine).queue).toEqual([2])
  })

  test('times the card served after the active one moves away', async () => {
    const { engine, ports } = await studyingEngine()
    intend(engine, { kind: 'move-cards', target: { kind: 'active' } })
    await flushPromises()

    fling(engine)

    const [vars] = ports.api.saveReview.mock.calls.at(-1)

    expect(vars.card_id).toBe(2)
    expect(vars.play).toMatchObject({ think_ms: 0, answer_ms: null, flip_backs: 0 })
  })

  test('a delete the prompt declines writes nothing', async () => {
    const { engine, ports } = await studyingEngine()
    ports.prompts.confirmDelete.mockResolvedValueOnce(false)

    intend(engine, DELETE_ACTIVE)
    await flushPromises()

    expect(ports.api.deleteCards).not.toHaveBeenCalled()
  })
})

describe('subscribers', () => {
  test('hear the new state before its effects run', async () => {
    const { engine, ports } = await studyingEngine()
    const seen = []
    engine.subscribe((state) => seen.push(state.session.record.entries.length))
    ports.api.saveReview.mockImplementation(() => {
      seen.push('save')

      return new Promise(() => {})
    })

    fling(engine)

    expect(seen).toEqual([1, 'save'])
  })

  test('hear a grade as one state, the next card already active under the departing one', async () => {
    const { engine } = await studyingEngine()
    const listener = vi.fn()
    engine.subscribe(listener)

    fling(engine)

    const [state] = listener.mock.calls[0]
    expect(listener).toHaveBeenCalledOnce()
    expect(state).toBe(engine.getState())
    expect(activeId(state.session.record)).toBe(2)
    expect(state.ui.handoff).toMatchObject({ phase: 'flinging', outgoing: { id: 1 } })
  })

  test('hear a landing as one state, the next card flipping in', async () => {
    const { engine } = await studyingEngine()
    fling(engine)
    const listener = vi.fn()
    engine.subscribe(listener)

    engine.dispatch({ type: 'fling-landed' })

    expect(listener).toHaveBeenCalledOnce()
    expect(engine.getState().ui.handoff).toMatchObject({ phase: 'flipping-in', incoming_id: 2 })
  })

  test('hear nothing for an input that leaves the state alone', async () => {
    const { engine } = await openedEngine()
    const listener = vi.fn()
    engine.subscribe(listener)

    engine.dispatch({ type: 'flip-in-done' })
    engine.dispatch({ type: 'retried' })

    expect(listener).not.toHaveBeenCalled()
  })

  test('hear nothing once unsubscribed', async () => {
    const { engine } = await openedEngine()
    const listener = vi.fn()
    const unsubscribe = engine.subscribe(listener)

    unsubscribe()
    intend(engine, { kind: 'deal' })
    intend(engine, { kind: 'start' })

    expect(listener).not.toHaveBeenCalled()
  })
})

describe('re-entrant dispatch', () => {
  test('commits a step before running its effects, so a nested input builds on it', async () => {
    const { engine, ports } = await studyingEngine()
    const seen = []
    ports.card.fling.mockImplementation(() => {
      seen.push(engine.getState().ui.handoff.phase)
      engine.dispatch({ type: 'fling-landed' })
    })

    intend(engine, { kind: 'grade', grade: Rating.Good })

    expect(seen).toEqual(['flinging'])
    expect(engine.getState().ui.handoff).toMatchObject({ phase: 'flipping-in', incoming_id: 2 })
  })

  test('the nested step reaches listeners after the outer commit', async () => {
    const { engine, ports } = await openedEngine()
    intend(engine, { kind: 'deal' })
    const heard = []
    engine.subscribe((state) => heard.push([state.session.record.phase, state.ui.handoff.phase]))
    ports.sfx.mockImplementation((id) => {
      if (id === 'session.intro') engine.dispatch({ type: 'deal-in-done' })
    })

    intend(engine, { kind: 'start' })

    expect(heard).toEqual([
      ['studying', 'dealing-in'],
      ['studying', 'flipping-in']
    ])
  })
})

describe('dispose', () => {
  test('drops a bootstrap that arrives after it', async () => {
    const { engine } = makeEngine()
    engine.open()

    engine.dispose()
    await flushPromises()

    expect(sessionOf(engine).status).toBe('loading')
  })

  test('drops a save that settles after it', async () => {
    const { engine } = await studyingEngine()
    grade(engine)

    engine.dispose()
    await flushPromises()

    expect(recordOf(engine).entries[0].save).toBe('pending')
  })

  test('cancels a pending hold', async () => {
    const { engine, ports, timers } = await studyingEngine()
    ports.api.saveReview.mockReturnValue(new Promise(() => {}))
    grade(engine)
    intend(engine, { kind: 'leave' })

    engine.dispose()

    expect(timers[0].cancelled).toBe(true)
  })

  test('ignores input after it and tells no listener', async () => {
    const { engine } = await openedEngine()
    intend(engine, { kind: 'deal' })
    const before = engine.getState()
    const listener = vi.fn()
    engine.subscribe(listener)

    engine.dispose()
    intend(engine, { kind: 'start' })

    expect(engine.getState()).toBe(before)
    expect(listener).not.toHaveBeenCalled()
  })

  test('drops a prompt answered after it', async () => {
    const { engine, ports } = await studyingEngine()

    intend(engine, { kind: 'delete-cards', target: { kind: 'active' } })
    engine.dispose()
    await flushPromises()

    expect(ports.api.deleteCards).not.toHaveBeenCalled()
  })
})

describe('awards', () => {
  test('bank each session bonus through the rewards port once it ends', async () => {
    const cards = Array.from({ length: 12 }, (_, i) => card(i + 1))
    const { engine, ports } = await studyingEngine({ cards })

    for (const _ of cards) {
      grade(engine)
      await flushPromises()
    }

    expect(recordOf(engine).phase).toBe('summary')
    expect(ports.rewards.award.mock.calls).toEqual([
      [expect.objectContaining({ kind: 'bank-score', key: 'study.round_cleared', clips: 10 })],
      [expect.objectContaining({ kind: 'bank-score', key: 'study.clean_sweep', clips: 10 })],
      [expect.objectContaining({ kind: 'bank-score', key: 'study.score_ladder', clips: 10 })]
    ])
  })

  async function finishedEngine(options) {
    const made = await studyingEngine(options)

    for (const _ of options.cards) {
      grade(made.engine)
      await flushPromises()
    }

    return made
  }

  const twelveCards = () => Array.from({ length: 12 }, (_, i) => card(i + 1))

  const roundOf = (ports) => ports.api.recordRound.mock.calls[0][0].round

  test('record the round once, at the target fixed at deal', async () => {
    const { ports } = await finishedEngine({ cards: twelveCards() })
    const pass = passPoints({ risk: 0.2 / 0.65, hardness: 0.25 })

    expect(ports.api.recordRound).toHaveBeenCalledExactlyOnceWith({
      kind: 'record-round',
      session_id: SESSION_ID,
      round: {
        target: expect.closeTo(0.72 * 12 * 0.5 * pass, 9),
        score: expect.closeTo(12 * pass, 9),
        cleared: true
      }
    })
  })

  test('fix the same target with or without a loadout', async () => {
    const plain = await finishedEngine({ cards: twelveCards() })
    const lucky = await finishedEngine({ cards: twelveCards(), loadout: ['beginners_luck'] })

    expect(roundOf(lucky.ports).target).toBe(roundOf(plain.ports).target)
  })

  test('bank the score in full when the round fails', async () => {
    const { engine, ports } = await studyingEngine({ cards: twelveCards() })
    const ratings = [...Array(3).fill(Rating.Good), ...Array(9).fill(Rating.Again)]

    for (const rating of ratings) {
      grade(engine, rating)
      await flushPromises()
    }

    expect(roundOf(ports).cleared).toBe(false)
    expect(ports.rewards.award).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ kind: 'bank-score', key: 'study.score_ladder', clips: 4 })
    )
  })

  test("a resumed session records the snapshot's target", async () => {
    const entries = [studyEntry(10), studyEntry(11)]
    const { engine, ports } = makeEngine({
      stored: snapshot({ queue: [10, 11, 12], entries, target: 99 })
    })
    ports.api.fetchCards.mockResolvedValue([card('10'), card('11'), card('12')])

    await openEngine({ engine, ports })
    dealtIn(engine)
    grade(engine)
    await flushPromises()

    expect(roundOf(ports).target).toBe(99)
  })
})

describe('the loadout', () => {
  test('is read from the rewards port when the session starts', async () => {
    const { engine } = await studyingEngine({ loadout: ['beginners_luck'] })

    expect(recordOf(engine).round.powerups.equipped).toEqual(['beginners_luck'])
  })

  test('a loadout change mid-session leaves Fortune as the start locked it', async () => {
    const { engine, ports } = await studyingEngine()
    ports.rewards.powerUps.mockReturnValue({ equipped: ['beginners_luck'], charges: {} })

    grade(engine)
    await flushPromises()

    expect(recordOf(engine).round.powerups.equipped).toEqual([])
    expect(recordOf(engine).round.score.fortune).toBe(1)
  })

  test("a locked Beginner's Luck lifts Fortune on each new pass and banks the top step", async () => {
    const cards = Array.from({ length: 12 }, (_, i) => card(i + 1))
    const { engine, ports } = await studyingEngine({ cards, loadout: ['beginners_luck'] })

    for (const _ of cards) {
      grade(engine)
      await flushPromises()
    }

    expect(recordOf(engine).round.score.fortune).toBeCloseTo(2.2)
    expect(ports.rewards.award.mock.calls).toEqual([
      [expect.objectContaining({ kind: 'bank-score', key: 'study.round_cleared', clips: 10 })],
      [expect.objectContaining({ kind: 'bank-score', key: 'study.clean_sweep', clips: 10 })],
      [expect.objectContaining({ kind: 'bank-score', key: 'study.score_ladder', clips: 10 })]
    ])
  })
})

describe('a hand play', () => {
  const cards = Array.from({ length: 8 }, (_, i) => card(i + 1))

  async function luckyEngine(charges = { draw_again: 1 }) {
    const made = await studyingEngine({ cards, loadout: ['beginners_luck'], charges })

    grade(made.engine)
    grade(made.engine)
    await flushPromises()

    return made
  }

  function drawAgain(engine, card_id) {
    intend(engine, { kind: 'power-up', act: { kind: 'play', key: 'draw_again' } })
    intend(engine, { kind: 'power-up', act: { kind: 'choose', option: card_id } })
  }

  function backInPlace(engine) {
    engine.dispatch({ type: 'card-returned' })
    engine.dispatch({ type: 'flip-in-done' })
  }

  test('rolls an offer, and a pick pays for the play through the rewards port once', async () => {
    const { engine, ports } = await luckyEngine()

    const { fortune } = recordOf(engine).round.score
    intend(engine, { kind: 'power-up', act: { kind: 'play', key: 'draw_again' } })
    const { options: offered } = recordOf(engine).round.powerups.pending
    intend(engine, { kind: 'power-up', act: { kind: 'choose', option: offered[0] } })

    expect(offered).toHaveLength(3)
    expect(ports.rewards.spend).toHaveBeenCalledExactlyOnceWith({
      kind: 'spend',
      key: 'draw_again',
      at: { kind: 'play', play: 0, charge: 0 },
      session_id: SESSION_ID
    })
    expect(recordOf(engine).round.score.fortune).toBe(fortune)
  })

  test('times the picked card, so its saved review carries its play', async () => {
    const { engine, ports } = await luckyEngine()
    intend(engine, { kind: 'power-up', act: { kind: 'play', key: 'draw_again' } })
    const [picked] = recordOf(engine).round.powerups.pending.options

    intend(engine, { kind: 'power-up', act: { kind: 'choose', option: picked } })
    backInPlace(engine)
    fling(engine)

    const [vars] = ports.api.saveReview.mock.calls.at(-1)

    expect(vars.card_id).toBe(picked)
    expect(vars.play).toEqual({
      think_ms: 0,
      answer_ms: null,
      flip_backs: 0,
      help_used: false,
      swipe: null
    })
  })

  test("leaves the card's return out of the picked card's think time", async () => {
    const { engine, ports } = await luckyEngine()
    const clockAt = (ms) => ports.clock.now.mockReturnValue(new Date(NOW.getTime() + ms))
    intend(engine, { kind: 'power-up', act: { kind: 'play', key: 'draw_again' } })
    const [picked] = recordOf(engine).round.powerups.pending.options

    clockAt(1000)
    intend(engine, { kind: 'power-up', act: { kind: 'choose', option: picked } })
    clockAt(1600)
    engine.dispatch({ type: 'card-returned' })
    clockAt(1900)
    engine.dispatch({ type: 'flip-in-done' })
    clockAt(2600)
    fling(engine)

    const [vars] = ports.api.saveReview.mock.calls.at(-1)

    expect(vars.card_id).toBe(picked)
    expect(vars.play).toMatchObject({ think_ms: 700 })
  })

  test('charges raised mid-session allow no second play', async () => {
    const { engine, ports } = await luckyEngine()
    drawAgain(engine, 5)
    backInPlace(engine)
    ports.rewards.powerUps.mockReturnValue({
      equipped: ['beginners_luck'],
      charges: { draw_again: 5 }
    })
    grade(engine)
    grade(engine)
    await flushPromises()

    intend(engine, { kind: 'power-up', act: { kind: 'play', key: 'draw_again' } })

    expect(recordOf(engine).round.powerups.pending).toBeNull()
    expect(ports.rewards.spend).toHaveBeenCalledOnce()
  })
})

describe('a start before the inventory loads', () => {
  function introsOf(ports) {
    return callsWith(ports.sfx, 'session.intro')
  }

  test('holds on the cover, then starts with the loadout once it loads', async () => {
    const { engine, ports, settleLoadout } = await openedEngine({ pending: true })

    intend(engine, { kind: 'deal' })
    intend(engine, { kind: 'start' })

    expect(engine.getState().ui.start_held).toBe(true)
    expect(recordOf(engine).phase).toBe('cover')
    expect(introsOf(ports)).toHaveLength(0)

    settleLoadout(['beginners_luck'])
    await flushPromises()

    expect(engine.getState().ui.start_held).toBe(false)
    expect(recordOf(engine).phase).toBe('studying')
    expect(recordOf(engine).round.powerups.equipped).toEqual(['beginners_luck'])
    expect(introsOf(ports)).toHaveLength(1)
  })

  test('starts with no power-ups when the inventory read failed', async () => {
    const { engine, settleLoadout } = await openedEngine({ pending: true })

    intend(engine, { kind: 'deal' })
    intend(engine, { kind: 'start' })
    settleLoadout([])
    await flushPromises()

    expect(recordOf(engine).phase).toBe('studying')
    expect(recordOf(engine).round.powerups.equipped).toEqual([])
  })

  test('a second tap while held waits once and starts once', async () => {
    const { engine, ports, settleLoadout } = await openedEngine({ pending: true })

    intend(engine, { kind: 'deal' })
    intend(engine, { kind: 'start' })
    const held = engine.getState()
    intend(engine, { kind: 'start' })

    expect(engine.getState()).toBe(held)
    expect(ports.rewards.settled).toHaveBeenCalledOnce()

    settleLoadout(['beginners_luck'])
    await flushPromises()

    expect(recordOf(engine).round.powerups.equipped).toEqual(['beginners_luck'])
    expect(introsOf(ports)).toHaveLength(1)
  })

  test('leaving while held never starts the session', async () => {
    const { engine, ports, settleLoadout } = await openedEngine({ pending: true })

    intend(engine, { kind: 'deal' })
    intend(engine, { kind: 'start' })
    intend(engine, { kind: 'leave' })

    expect(engine.getState().ui.start_held).toBe(false)

    const left = engine.getState()
    settleLoadout(['beginners_luck'])
    await flushPromises()

    expect(engine.getState()).toBe(left)
    expect(introsOf(ports)).toHaveLength(0)
  })

  test('disposing while held never starts the session', async () => {
    const { engine, ports, settleLoadout } = await openedEngine({ pending: true })

    intend(engine, { kind: 'deal' })
    intend(engine, { kind: 'start' })
    const held = engine.getState()
    engine.dispose()
    settleLoadout(['beginners_luck'])
    await flushPromises()

    expect(engine.getState()).toBe(held)
    expect(introsOf(ports)).toHaveLength(0)
  })
})

describe('the card-served fact', () => {
  function servingId(session) {
    if (session.status !== 'live' || !isServing(session.record)) return null

    return activeId(session.record)
  }

  async function grades(engine, count) {
    for (let index = 0; index < count; index++) {
      grade(engine)
      await flushPromises()
    }
  }

  async function opened(made) {
    const heard = []
    transitions.heard = heard
    await openEngine(made)

    return heard
  }

  function moveOut(engine, card_id) {
    engine.dispatch({ type: 'cards-moved', card_ids: [card_id], deck_id: 9 })
  }

  const SCENARIOS = {
    'a session graded through to its summary': async () => {
      const made = makeEngine({ cards: [card(1), card(2), card(3)] })
      const heard = await opened(made)
      intend(made.engine, { kind: 'deal' })
      intend(made.engine, { kind: 'start' })
      await grades(made.engine, 3)

      return heard
    },
    'failed saves never served again': async () => {
      const made = makeEngine({ cards: [card(1), card(2), card(3)] })
      made.ports.api.saveReview
        .mockResolvedValueOnce('failed')
        .mockResolvedValueOnce('saved')
        .mockResolvedValueOnce('failed')
      const heard = await opened(made)
      intend(made.engine, { kind: 'deal' })
      intend(made.engine, { kind: 'start' })
      await grades(made.engine, 3)

      return heard
    },
    'cards removed and deleted, active or not': async () => {
      const made = makeEngine({ cards: [card(1), card(2), card(3), card(4), card(5)] })
      const heard = await opened(made)
      moveOut(made.engine, 3)
      moveOut(made.engine, 1)
      intend(made.engine, { kind: 'deal' })
      intend(made.engine, { kind: 'start' })
      made.engine.dispatch({ type: 'delete-confirmed', card_ids: [2, 5] })
      await flushPromises()
      moveOut(made.engine, 4)

      return heard
    },
    'a stop with a save in flight': async () => {
      const made = makeEngine({ cards: [card(1), card(2), card(3)] })
      made.ports.api.saveReview.mockReturnValueOnce(new Promise(() => {}))
      const heard = await opened(made)
      intend(made.engine, { kind: 'deal' })
      intend(made.engine, { kind: 'start' })
      dealtIn(made.engine)
      await grades(made.engine, 1)
      intend(made.engine, { kind: 'leave' })
      made.timers[0].fn()

      return heard
    },
    'a refresh-resume with an unconfirmed save': async () => {
      const entries = [studyEntry(10), { ...studyEntry(11), save: 'pending' }]
      const made = makeEngine({ stored: snapshot({ queue: [10, 11, 12], entries }) })
      made.ports.api.fetchCards.mockResolvedValue([card('10'), card('11'), card('12')])
      const heard = await opened(made)
      await grades(made.engine, 1)

      return heard
    }
  }

  test.each(Object.keys(SCENARIOS))(
    'fires exactly when the served card changes: %s',
    async (name) => {
      const heard = await SCENARIOS[name]()
      transitions.heard = null

      expect(heard.length).toBeGreaterThan(1)

      for (const { before, after, facts } of heard) {
        const served = facts.filter((fact) => fact.kind === 'card-served')
        const next = servingId(after)
        const expected = next !== null && next !== servingId(before) ? [next] : []

        expect(served.map((fact) => fact.card_id)).toEqual(expected)
      }
    }
  )
})
