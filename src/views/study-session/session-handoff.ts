import { startingSideOf } from './card-flip'
import { activeCardOf, isEnding, lifecycleOf, type StudyCard } from './session-progress'
import type { FaceSide } from './session-record-types'
import type { StudySession } from './session-types'
import type { SfxEffect } from './screen-effects'
import { NO_EFFECTS, type SliceInput, type Step } from './step'
import type { SessionFact } from './session-facts'

export type Handoff =
  | { phase: 'idle' }
  | { phase: 'flinging'; outgoing: StudyCard; side: FaceSide }
  | { phase: 'dealing-in'; incoming_id: number; side: FaceSide }
  | { phase: 'held'; incoming_id: number; side: FaceSide }
  | { phase: 'flipping-in'; incoming_id: number; side: FaceSide }

export type Stage = { handoff: Handoff }

export type StageStep = Step<Stage, SfxEffect>

type Incoming = Extract<Handoff, { incoming_id: number }>

type StageInput = Pick<SliceInput, 'session' | 'facts'>

type Landing = { held: boolean }

type Waiting = 'held' | 'dealing-in'

type Arrival = { incoming_id: number; phase: 'held' | 'flipping-in' }

export const IDLE: Handoff = { phase: 'idle' }

const FLIP_IN_SFX: SfxEffect = { kind: 'sfx', id: 'nav.page-forward' }

export function isGradable(session: StudySession): boolean {
  const gradable = lifecycleOf(session) === 'studying' && !isEnding(session)

  return gradable && activeCardOf(session) !== undefined
}

export function flingLanded(stage: Stage, session: StudySession, { held }: Landing): StageStep {
  if (stage.handoff.phase !== 'flinging') return unchanged(stage)

  const incoming = activeCardOf(session)

  if (!isGradable(session) || !incoming) return withHandoff(stage, IDLE, NO_EFFECTS)

  return incomingStep(stage, session, {
    incoming_id: incoming.id,
    phase: held ? 'held' : 'flipping-in'
  })
}

export function holdReleased(stage: Stage, session: StudySession): StageStep {
  return revealWaiting(stage, session, 'held')
}

export function stageOn(stage: Stage, input: StageInput): StageStep {
  const started = startedOf(input.facts)

  if (started !== null) return dealingIn(stage, input.session, started)

  return reconciled(stage, input.session)
}

export function dealInDone(stage: Stage, session: StudySession): StageStep {
  return revealWaiting(stage, session, 'dealing-in')
}

export function flipInDone(stage: Stage): StageStep {
  if (stage.handoff.phase !== 'flipping-in') return unchanged(stage)

  return withHandoff(stage, IDLE, NO_EFFECTS)
}

function dealingIn(stage: Stage, session: StudySession, incoming_id: number): StageStep {
  const dealing = incomingHandoff('dealing-in', session, incoming_id)

  return reconciled({ ...stage, handoff: dealing }, session)
}

function reconciled(stage: Stage, session: StudySession): StageStep {
  const { handoff } = stage

  if (handoff.phase === 'idle' || handoff.phase === 'flinging') return unchanged(stage)
  if (!isStudying(session)) return withHandoff(stage, IDLE, NO_EFFECTS)
  if (!isStillIncoming(session, handoff)) return withHandoff(stage, IDLE, NO_EFFECTS)
  if (handoff.phase === 'held' && isEnding(session)) return withHandoff(stage, IDLE, NO_EFFECTS)

  return unchanged(stage)
}

function revealWaiting(stage: Stage, session: StudySession, waiting: Waiting): StageStep {
  const { handoff } = stage

  if (!isWaitingIn(handoff, waiting)) return unchanged(stage)
  if (!isGradable(session) || !isStillIncoming(session, handoff)) {
    return withHandoff(stage, IDLE, NO_EFFECTS)
  }

  return incomingStep(stage, session, { incoming_id: handoff.incoming_id, phase: 'flipping-in' })
}

function incomingStep(stage: Stage, session: StudySession, arrival: Arrival): StageStep {
  const { incoming_id, phase } = arrival
  const next = incomingHandoff(phase, session, incoming_id)
  const effects = phase === 'flipping-in' ? [FLIP_IN_SFX] : NO_EFFECTS

  return withHandoff(stage, next, effects)
}

function isWaitingIn(handoff: Handoff, waiting: Waiting): handoff is Incoming {
  return handoff.phase === waiting
}

function incomingHandoff(
  phase: Incoming['phase'],
  session: StudySession,
  incoming_id: number
): Handoff {
  const incoming = activeCardOf(session)
  const side = startingSideOf(session, incoming)

  return { phase, incoming_id, side }
}

function startedOf(facts: readonly SessionFact[]): number | null {
  const started = facts.flatMap((fact) => (fact.kind === 'study-started' ? [fact.card_id] : []))

  return started.at(-1) ?? null
}

function isStudying(session: StudySession): boolean {
  return lifecycleOf(session) === 'studying'
}

function isStillIncoming(session: StudySession, handoff: Incoming): boolean {
  return activeCardOf(session)?.id === handoff.incoming_id
}

function withHandoff(stage: Stage, handoff: Handoff, effects: readonly SfxEffect[]): StageStep {
  return { state: { ...stage, handoff }, effects }
}

function unchanged(stage: Stage): StageStep {
  return { state: stage, effects: NO_EFFECTS }
}
