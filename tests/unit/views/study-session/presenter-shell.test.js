import { describe, test, expect, vi } from 'vite-plus/test'
import { createSessionPresenter } from '@/views/study-session/presenter-shell'

function live(phase) {
  const record = { session_id: 's1', deck_ids: [1], queue: [1], phase, entries: [], sides: {} }

  return { status: 'live', record, cards: new Map([[1, { id: 1, deck_id: 1 }]]), decks: [] }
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
    emit(next) {
      state = next
      for (const listener of listeners) listener(next)
    },
    listenerCount: () => listeners.size
  }
}

const BACK = { type: 'intent', intent: { kind: 'back' } }

describe('createSessionPresenter', () => {
  test('starts from the engine state', () => {
    const engine = fakeEngine()
    const presenter = createSessionPresenter(engine, { session: vi.fn() })

    expect(presenter.getState().session).toBe(engine.getState())
    expect(presenter.getState().position).toEqual({
      phase: 'study',
      stage: 'studying',
      overlay: null
    })
  })

  test('moves the position when the engine reports a new session', () => {
    const engine = fakeEngine()
    const presenter = createSessionPresenter(engine, { session: vi.fn() })
    const listener = vi.fn()
    presenter.subscribe(listener)

    engine.emit(live('summary'))

    expect(presenter.getState().position).toEqual({ phase: 'summary', view: { kind: 'payout' } })
    expect(listener).toHaveBeenCalledWith(presenter.getState())
  })

  test('runs a command effect through the session port', () => {
    const session = vi.fn()
    const presenter = createSessionPresenter(fakeEngine(), { session })

    presenter.dispatch(BACK)

    expect(session).toHaveBeenCalledExactlyOnceWith({ type: 'leave' })
  })

  test('notifies no listener when an input leaves the state as it was', () => {
    const presenter = createSessionPresenter(fakeEngine(), { session: vi.fn() })
    const listener = vi.fn()
    presenter.subscribe(listener)

    presenter.dispatch(BACK)

    expect(listener).not.toHaveBeenCalled()
  })

  test('commits its state before running effects, so a nested report builds on it', () => {
    const engine = fakeEngine()
    const seen = []
    const ports = {
      session: () => {
        seen.push(presenter.getState().position)
        engine.emit(live('summary'))
      }
    }
    const presenter = createSessionPresenter(engine, ports)
    presenter.dispatch({ type: 'intent', intent: { kind: 'open-settings' } })
    presenter.dispatch({ type: 'intent', intent: { kind: 'dismiss' } })
    presenter.dispatch(BACK)

    expect(seen).toEqual([{ phase: 'study', stage: 'studying', overlay: null }])
    expect(presenter.getState().position).toEqual({ phase: 'summary', view: { kind: 'payout' } })
  })

  test('the nested report reaches listeners after the outer commit', () => {
    const engine = fakeEngine()
    const presenter = createSessionPresenter(engine, {
      session: () => engine.emit(live('summary'))
    })
    const phases = []
    presenter.subscribe((state) => phases.push(state.position.phase))

    presenter.dispatch(BACK)

    expect(phases).toEqual(['summary'])
  })

  test('dispose stops following the engine and ignores later input', () => {
    const engine = fakeEngine()
    const session = vi.fn()
    const presenter = createSessionPresenter(engine, { session })
    const before = presenter.getState()

    presenter.dispose()
    engine.emit(live('summary'))
    presenter.dispatch(BACK)

    expect(engine.listenerCount()).toBe(0)
    expect(presenter.getState()).toBe(before)
    expect(session).not.toHaveBeenCalled()
  })
})
