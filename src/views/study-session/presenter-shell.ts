import {
  present,
  presentFrom,
  type PresentEffect,
  type PresentInput,
  type PresentState
} from './session-presenter'
import type { SessionCommand, StudySessionEngine } from './session-engine'

export type PresenterPorts = {
  session: (command: SessionCommand) => void
}

export type PresenterListener = (state: PresentState) => void

export type SessionPresenter = {
  getState: () => PresentState
  subscribe: (listener: PresenterListener) => () => void
  dispatch: (input: PresentInput) => void
  dispose: () => void
}

type SessionSource = Pick<StudySessionEngine, 'getState' | 'subscribe'>

export function createSessionPresenter(
  engine: SessionSource,
  ports: PresenterPorts
): SessionPresenter {
  const listeners = new Set<PresenterListener>()
  const initial = engine.getState()
  let state = presentFrom(initial)
  let disposed = false

  const unsubscribe = engine.subscribe((session) => dispatch({ type: 'session-changed', session }))

  function getState() {
    return state
  }

  function subscribe(listener: PresenterListener) {
    listeners.add(listener)

    return () => {
      listeners.delete(listener)
    }
  }

  function dispatch(input: PresentInput) {
    if (disposed) return

    const next = present(state, input)
    const changed = next.state !== state
    state = next.state

    if (changed) for (const listener of listeners) listener(state)

    run(next.effects)
  }

  function run(effects: readonly PresentEffect[]) {
    for (const effect of effects) ports.session(effect.command)
  }

  function dispose() {
    disposed = true
    unsubscribe()
    listeners.clear()
  }

  return { getState, subscribe, dispatch, dispose }
}
