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
import type { SessionPorts } from './session-ports'
import type { SessionPrompts } from './session-prompts'
import type { SfxRole } from '@/sfx/roles'

export type PresenterPorts = {
  session: (command: SessionCommand) => void
  fling: (grade: Grade) => void
  sfx: (id: SfxRole) => void
  prompts: SessionPrompts
  rewarding: () => boolean
  clock: Pick<SessionPorts['clock'], 'now'>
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
  const opened_at = ports.clock.now()
  let state = presentFrom(initial, opened_at)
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
    const at = ports.clock.now()

    dispatch({ type: 'session-changed', session, awards, rewarding, at })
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
    if (effect.kind === 'confirm-delete') return confirmDelete(effect.card_ids)

    ports.sfx(effect.id)
  }

  function confirmDelete(card_ids: number[]) {
    void ports.prompts.confirmDelete(card_ids.length).then((confirmed) => {
      if (confirmed) dispatch({ type: 'delete-confirmed', card_ids })
    })
  }

  function dispose() {
    disposed = true
    unsubscribe()
    listeners.clear()
  }

  return { getState, subscribe, dispatch, dispose }
}
