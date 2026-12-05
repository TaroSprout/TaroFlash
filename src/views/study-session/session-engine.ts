import type { HandCharges } from '@shared/powerups'
import { step } from './session-machine'
import { INITIAL, type StudyContext, type StudyState } from './session-state'
import { createSessionRunner } from './session-runner'
import type { StudyEvent } from './session-inputs'
import type { StudyPorts } from './session-ports'

export type StudyListener = (state: StudyState) => void

export type StudySessionEngine = {
  getState: () => StudyState
  subscribe: (listener: StudyListener) => () => void
  dispatch: (event: StudyEvent) => void
  open: () => void
  dispose: () => void
}

type SessionInput = { deck_ids: number[] }

const NO_CHARGES: HandCharges = {}

export function createStudySession(
  { deck_ids }: SessionInput,
  ports: StudyPorts
): StudySessionEngine {
  const listeners = new Set<StudyListener>()
  const runner = createSessionRunner(ports, dispatch)
  let state: StudyState = INITIAL
  let disposed = false

  function getState() {
    return state
  }

  function subscribe(listener: StudyListener) {
    listeners.add(listener)

    return () => {
      listeners.delete(listener)
    }
  }

  function dispatch(event: StudyEvent) {
    if (disposed) return

    const ctx = contextOf()
    const next = step(state, event, ctx)
    const changed = next.state !== state
    state = next.state

    if (changed) for (const listener of listeners) listener(state)

    runner.run(next.effects)
  }

  function contextOf(): StudyContext {
    const rewarding = ports.rewards.enabled()

    return {
      at: ports.clock.now(),
      rewarding,
      loadout: rewarding ? ports.rewards.loadout() : [],
      charges: rewarding ? ports.rewards.charges() : NO_CHARGES
    }
  }

  function open() {
    const stored = ports.storage.read()

    dispatch({ type: 'opened', deck_ids, stored })
  }

  function dispose() {
    disposed = true
    listeners.clear()
    runner.dispose()
  }

  return { getState, subscribe, dispatch, open, dispose }
}
