import type { Grade } from 'ts-fsrs'
import { isAwardEffect } from './session-rewards'
import { isAwardFact, type SessionFact } from './session-facts'
import { scheduleGrade } from './session-grading'
import { activeCardOf } from './session-progress'
import { indexDecks } from './deck-index'
import { UNOPENED } from './session-boot'
import { reduce } from './study-session'
import { isPromptAnswer } from './session-prompts'
import { createSessionRunner, type RunnerReport } from './session-runner'
import type { SessionEvent, SessionTransition, StudySession } from './session-types'
import type { SessionPorts, StudyPorts } from './session-ports'

export type SessionCommand =
  | { type: 'open' }
  | { type: 'retry' }
  | { type: 'start' }
  | { type: 'grade'; rating: Grade }
  | { type: 'leave' }
  | { type: 'exit' }
  | { type: 'save-card'; card_id: number; values: Partial<Card> }
  | { type: 'delete-cards'; card_ids: number[] }
  | { type: 'card-removed'; card_id: number }

export type SessionListener = (session: StudySession, facts: readonly SessionFact[]) => void

export type StudySessionEngine = {
  getState: () => StudySession
  subscribe: (listener: SessionListener) => () => void
  dispatch: (command: SessionCommand) => void
  dispose: () => void
}

type SessionInput = { deck_ids: number[] }

export function createStudySession(
  { deck_ids }: SessionInput,
  ports: StudyPorts
): StudySessionEngine {
  const listeners = new Set<SessionListener>()
  const runner = createSessionRunner(ports, settled)
  let state: StudySession = UNOPENED
  let disposed = false

  function getState() {
    return state
  }

  function subscribe(listener: SessionListener) {
    listeners.add(listener)

    return () => {
      listeners.delete(listener)
    }
  }

  function dispatch(command: SessionCommand) {
    const event = eventOf(state, command)

    if (event) report(event)
  }

  function eventOf(current: StudySession, command: SessionCommand): SessionEvent | undefined {
    if (command.type === 'open') return { type: 'opened', deck_ids, stored: ports.storage.read() }
    if (command.type === 'retry') return { type: 'retried' }
    if (command.type === 'start') return { type: 'started' }
    if (command.type === 'leave') return { type: 'left' }
    if (command.type === 'exit') return { type: 'exited' }
    if (command.type === 'grade') return gradedEvent(current, command.rating, ports.clock)
    if (command.type === 'save-card') return { ...command, type: 'card-save-requested' }
    if (command.type === 'delete-cards') return { ...command, type: 'delete-requested' }

    return command
  }

  function settled(event: RunnerReport) {
    if (!isPromptAnswer(event)) report(event)
  }

  function report(event: SessionEvent) {
    if (disposed) return

    const reduced = reduce(state, event)
    const next = gateRewards(reduced)
    const heard = next.state !== state || next.facts.length > 0
    state = next.state

    if (heard) for (const listener of listeners) listener(state, next.facts)

    runner.run(next.effects)
  }

  function gateRewards(next: SessionTransition): SessionTransition {
    if (ports.rewards.enabled()) return next

    const facts = next.facts.filter((fact) => !isAwardFact(fact))
    const effects = next.effects.filter((effect) => !isAwardEffect(effect))

    return { ...next, facts, effects }
  }

  function dispose() {
    disposed = true
    listeners.clear()
    runner.dispose()
  }

  return { getState, subscribe, dispatch, dispose }
}

function gradedEvent(
  session: StudySession,
  rating: Grade,
  clock: SessionPorts['clock']
): SessionEvent | undefined {
  const card = activeCardOf(session)

  if (!card || session.status !== 'live') return undefined

  const scheduler = indexDecks(session.decks).schedulerFor(card.deck_id)
  const now = clock.now()
  const scheduled = scheduleGrade(card, scheduler, rating, now)

  return { type: 'graded', scheduled }
}
