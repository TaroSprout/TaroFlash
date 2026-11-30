import { describe, test, expect, vi } from 'vite-plus/test'
import { Rating } from 'ts-fsrs'
import { flushPromises } from '@vue/test-utils'
import { createSessionPresenter } from '@/views/study-session/presenter-shell'

const NOW = new Date('2026-03-01T12:00:00Z')

function live(phase) {
  const record = { session_id: 's1', deck_ids: [1], queue: [1], phase, entries: [], sides: {} }

  return { status: 'live', record, cards: new Map([[1, { id: 1, deck_id: 1 }]]), decks: [] }
}

function twoCards(served = []) {
  const entries = served.map((card_id) => ({ card_id, result: {}, save: 'saved' }))
  const record = {
    session_id: 's1',
    deck_ids: [1],
    queue: [1, 2],
    phase: 'studying',
    entries,
    sides: {}
  }
  const cards = new Map([
    [1, { id: 1, deck_id: 1 }],
    [2, { id: 2, deck_id: 1 }]
  ])

  return { status: 'live', record, cards, decks: [] }
}

function fakeEngine(initial = live('studying')) {
  const listeners = new Set()
  let state = initial

  return {
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener)

      return () => listeners.delete(listener)
    },
    emit(next, effects = []) {
      state = next
      for (const listener of listeners) listener(next, effects)
    },
    listenerCount: () => listeners.size
  }
}

const BACK = { type: 'intent', intent: { kind: 'back' } }

function portsWith(overrides = {}) {
  return {
    session: vi.fn(),
    fling: vi.fn(),
    sfx: vi.fn(),
    rewarding: () => true,
    clock: { now: () => NOW },
    prompts: {
      confirmDelete: vi.fn().mockResolvedValue(false),
      pickMoveTarget: vi.fn().mockResolvedValue(undefined)
    },
    ...overrides
  }
}

const DELETE_ACTIVE = {
  type: 'intent',
  intent: { kind: 'delete-cards', target: { kind: 'active' } }
}

const MOVE_ACTIVE = {
  type: 'intent',
  intent: { kind: 'move-cards', target: { kind: 'active' } }
}

function movePorts(pickMoveTarget, overrides = {}) {
  const prompts = { confirmDelete: vi.fn(), pickMoveTarget }

  return portsWith({ prompts, ...overrides })
}

function deferred() {
  let resolve
  const promise = new Promise((settle) => (resolve = settle))

  return { promise, resolve }
}

describe('createSessionPresenter', () => {
  test('starts from the engine state', () => {
    const engine = fakeEngine()
    const presenter = createSessionPresenter(engine, portsWith())

    expect(presenter.getState().session).toBe(engine.getState())
    expect(presenter.getState().position).toEqual({
      phase: 'study',
      stage: 'studying',
      overlay: null
    })
  })

  test('moves the position when the engine reports a new session', () => {
    const engine = fakeEngine()
    const presenter = createSessionPresenter(engine, portsWith())
    const listener = vi.fn()
    presenter.subscribe(listener)

    engine.emit(live('summary'))

    expect(presenter.getState().position).toEqual({ phase: 'summary', view: { kind: 'payout' } })
    expect(listener).toHaveBeenCalledWith(presenter.getState())
  })

  test('runs a command effect through the session port', () => {
    const session = vi.fn()
    const presenter = createSessionPresenter(fakeEngine(), portsWith({ session }))

    presenter.dispatch(BACK)

    expect(session).toHaveBeenCalledExactlyOnceWith({ type: 'leave' })
  })

  test('notifies no listener when an input leaves the state as it was', () => {
    const presenter = createSessionPresenter(fakeEngine(), portsWith())
    const listener = vi.fn()
    presenter.subscribe(listener)

    presenter.dispatch(BACK)

    expect(listener).not.toHaveBeenCalled()
  })

  test('commits its state before running effects, so a nested report builds on it', () => {
    const engine = fakeEngine()
    const seen = []
    const ports = portsWith({
      session: () => {
        seen.push(presenter.getState().position)
        engine.emit(live('summary'))
      }
    })
    const presenter = createSessionPresenter(engine, ports)
    presenter.dispatch({ type: 'intent', intent: { kind: 'open-settings' } })
    presenter.dispatch({ type: 'intent', intent: { kind: 'dismiss' } })
    presenter.dispatch(BACK)

    expect(seen).toEqual([{ phase: 'study', stage: 'studying', overlay: null }])
    expect(presenter.getState().position).toEqual({ phase: 'summary', view: { kind: 'payout' } })
  })

  test('the nested report reaches listeners after the outer commit', () => {
    const engine = fakeEngine()
    const presenter = createSessionPresenter(
      engine,
      portsWith({ session: () => engine.emit(live('summary')) })
    )
    const phases = []
    presenter.subscribe((state) => phases.push(state.position.phase))

    presenter.dispatch(BACK)

    expect(phases).toEqual(['summary'])
  })

  test('hands the transition awards to present, filtered from its other effects', () => {
    const engine = fakeEngine()
    const presenter = createSessionPresenter(engine, portsWith())
    const award = { kind: 'award-hot-streak', recover: false }

    engine.emit(live('studying'), [{ kind: 'persist', snapshot: {} }, award])

    expect(presenter.getState().announcements.queue).toMatchObject([{ key: 'hot-streak' }])
  })

  test('drops the awards while the rewarding port says rewards are off', () => {
    const engine = fakeEngine()
    const presenter = createSessionPresenter(engine, portsWith({ rewarding: () => false }))

    engine.emit(live('studying'), [{ kind: 'award-hot-streak', recover: false }])

    expect(presenter.getState().announcements.queue).toEqual([])
  })

  test('runs fling and sfx effects through their ports', () => {
    const engine = fakeEngine(twoCards())
    const ports = portsWith()
    const presenter = createSessionPresenter(engine, ports)

    presenter.dispatch({ type: 'intent', intent: { kind: 'grade', grade: Rating.Hard } })

    expect(ports.fling).toHaveBeenCalledExactlyOnceWith(Rating.Hard)
  })

  test('a grade nests the engine report inside the landing, each step building on the last', () => {
    const engine = fakeEngine(twoCards())
    const order = []
    const ports = portsWith({
      session: (command) => {
        order.push(['command', command.type, presenter.getState().handoff.phase])
        engine.emit(twoCards([1]), [])
        order.push(['returned', presenter.getState().handoff.phase])
      },
      sfx: (id) => order.push(['sfx', id, presenter.getState().handoff.phase])
    })
    const presenter = createSessionPresenter(engine, ports)
    presenter.subscribe((state) => order.push(['heard', state.handoff.phase]))
    presenter.dispatch({ type: 'fling-started', card_id: 1, grade: Rating.Good })

    presenter.dispatch({ type: 'fling-landed' })

    expect(order).toEqual([
      ['heard', 'flinging'],
      ['heard', 'handing-off'],
      ['command', 'grade', 'handing-off'],
      ['heard', 'flipping-in'],
      ['sfx', 'nav.page-forward', 'flipping-in'],
      ['returned', 'flipping-in']
    ])
  })

  test('a delete prompt asks to confirm with the card count', () => {
    const ports = portsWith()
    const presenter = createSessionPresenter(fakeEngine(), ports)

    presenter.dispatch(DELETE_ACTIVE)

    expect(ports.prompts.confirmDelete).toHaveBeenCalledExactlyOnceWith(1)
  })

  test('a confirmed delete reaches the session port as a delete-cards command', async () => {
    const session = vi.fn()
    const confirmDelete = vi.fn().mockResolvedValue(true)
    const presenter = createSessionPresenter(
      fakeEngine(),
      portsWith({ session, prompts: { confirmDelete } })
    )

    presenter.dispatch(DELETE_ACTIVE)
    await flushPromises()

    expect(session).toHaveBeenCalledExactlyOnceWith({ type: 'delete-cards', card_ids: [1] })
  })

  test('a dismissed delete prompt sends nothing', async () => {
    const session = vi.fn()
    const presenter = createSessionPresenter(fakeEngine(), portsWith({ session }))

    presenter.dispatch(DELETE_ACTIVE)
    await flushPromises()

    expect(session).not.toHaveBeenCalled()
  })

  test('a move prompt asks for a target with the cards and their decks', () => {
    const pickMoveTarget = vi.fn().mockResolvedValue(undefined)
    const presenter = createSessionPresenter(fakeEngine(), movePorts(pickMoveTarget))

    presenter.dispatch(MOVE_ACTIVE)

    expect(pickMoveTarget).toHaveBeenCalledExactlyOnceWith({
      kind: 'pick-move-target',
      cards: [expect.objectContaining({ id: 1, deck_id: 1 })],
      source_deck_ids: [1],
      current_deck_id: 1
    })
  })

  test('a card moved to another deck leaves the session through the session port', async () => {
    const session = vi.fn()
    const pickMoveTarget = vi.fn().mockResolvedValue({ deck_id: 9 })
    const presenter = createSessionPresenter(fakeEngine(), movePorts(pickMoveTarget, { session }))

    presenter.dispatch(MOVE_ACTIVE)
    await flushPromises()

    expect(session).toHaveBeenCalledExactlyOnceWith({ type: 'card-removed', card_id: 1 })
  })

  test('a dismissed move prompt sends nothing', async () => {
    const session = vi.fn()
    const pickMoveTarget = vi.fn().mockResolvedValue(undefined)
    const presenter = createSessionPresenter(fakeEngine(), movePorts(pickMoveTarget, { session }))

    presenter.dispatch(MOVE_ACTIVE)
    await flushPromises()

    expect(session).not.toHaveBeenCalled()
  })

  test('a move answered after dispose sends nothing', async () => {
    const session = vi.fn()
    const answer = deferred()
    const pickMoveTarget = vi.fn(() => answer.promise)
    const presenter = createSessionPresenter(fakeEngine(), movePorts(pickMoveTarget, { session }))
    presenter.dispatch(MOVE_ACTIVE)

    presenter.dispose()
    answer.resolve({ deck_id: 9 })
    await flushPromises()

    expect(session).not.toHaveBeenCalled()
  })

  test('a delete confirmed after dispose sends nothing', async () => {
    const session = vi.fn()
    const answer = deferred()
    const confirmDelete = vi.fn(() => answer.promise)
    const presenter = createSessionPresenter(
      fakeEngine(),
      portsWith({ session, prompts: { confirmDelete } })
    )
    presenter.dispatch(DELETE_ACTIVE)

    presenter.dispose()
    answer.resolve(true)
    await flushPromises()

    expect(session).not.toHaveBeenCalled()
  })

  test('dispose stops following the engine and ignores later input', () => {
    const engine = fakeEngine()
    const session = vi.fn()
    const presenter = createSessionPresenter(engine, portsWith({ session }))
    const before = presenter.getState()

    presenter.dispose()
    engine.emit(live('summary'))
    presenter.dispatch(BACK)

    expect(engine.listenerCount()).toBe(0)
    expect(presenter.getState()).toBe(before)
    expect(session).not.toHaveBeenCalled()
  })
})
