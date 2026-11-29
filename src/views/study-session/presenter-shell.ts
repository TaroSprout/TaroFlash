import {
  present,
  presentFrom,
  type PresentEffect,
  type PresentInput,
  type PresentState
} from './session-presenter'
import { isAwardEffect } from './session-rewards'
import type { Grade } from 'ts-fsrs'
import type { SessionCommand, StudySessionEngine } from './session-engine'
import type { StudyEffect, StudySession } from './study-session'
import type { SfxRole } from '@/sfx/roles'

export type PresenterPorts = {
  session: (command: SessionCommand) => void
  fling: (grade: Grade) => void
  sfx: (id: SfxRole) => void
  rewarding: () => boolean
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

  const unsubscribe = engine.subscribe(onSessionChanged)

  function getState() {
    return state
  }

  function subscribe(listener: PresenterListener) {
    listeners.add(listener)

    return () => {
      listeners.delete(listener)
    }
  }

  function onSessionChanged(session: StudySession, effects: readonly StudyEffect[]) {
    const awards = effects.filter(isAwardEffect)
    const rewarding = ports.rewarding()

    dispatch({ type: 'session-changed', session, awards, rewarding })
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
    for (const effect of effects) runEffect(effect)
  }

  function runEffect(effect: PresentEffect) {
    if (effect.kind === 'command') return ports.session(effect.command)
    if (effect.kind === 'fling') return ports.fling(effect.grade)

    ports.sfx(effect.id)
  }

  function dispose() {
    disposed = true
    unsubscribe()
    listeners.clear()
  }

  return { getState, subscribe, dispatch, dispose }
}
