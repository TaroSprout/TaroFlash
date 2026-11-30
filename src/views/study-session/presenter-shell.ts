import {
  present,
  presentFrom,
  type PresentEffect,
  type PresentInput,
  type PresentState
} from './session-presenter'
import type { SessionFact } from './session-facts'
import type { SessionCommand, StudySessionEngine } from './session-engine'
import type { StudySession } from './session-types'
import type { StudyPorts } from './session-ports'
import { isPromptAnswer } from './session-prompts'
import { createSessionRunner, type RunnerReport } from './session-runner'

export type PresenterPorts = StudyPorts & { session: (command: SessionCommand) => void }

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
  const runner = createSessionRunner(ports, answered)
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

  function onSessionChanged(session: StudySession, facts: readonly SessionFact[]) {
    const at = ports.clock.now()

    dispatch({ type: 'session-changed', session, facts, at })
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

    runner.run([effect])
  }

  function answered(event: RunnerReport) {
    if (isPromptAnswer(event)) dispatch(event)
  }

  function dispose() {
    disposed = true
    unsubscribe()
    listeners.clear()
    runner.dispose()
  }

  return { getState, subscribe, dispatch, dispose }
}
