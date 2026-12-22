import { startingSideOf } from './card-flip'
import {
  activeCardOf,
  hasPendingChoice,
  isEnding,
  lifecycleOf,
  type StudyCard,
  type FaceSide,
  type StudySession,
  type SessionFact
} from '@/composables/study-session'
import type { SfxEffect } from './screen-effects'
import { NO_EFFECTS, type SliceInput, type Step } from './step'

export type Handoff =
  | { phase: 'idle' }
  | { phase: 'flinging'; outgoing: StudyCard; side: FaceSide }
  | { phase: 'dealing-in'; incoming_id: string; side: FaceSide }
  | { phase: 'held'; incoming_id: string; side: FaceSide }
  | { phase: 'flipping-in'; incoming_id: string; side: FaceSide }
  | { phase: 'stowed' }
  | { phase: 'returning' }
  | { phase: 'turning-up'; incoming_id: string; side: FaceSide }

export type Stage = { handoff: Handoff }

export type StageStep = Step<Stage, SfxEffect>

type Incoming = Extract<Handoff, { incoming_id: string }>

type Away = Extract<Handoff, { phase: 'stowed' | 'returning' | 'turning-up' }>

type StageInput = Pick<SliceInput, 'session' | 'event' | 'facts'>

type Landing = { held: boolean }

type Waiting = 'held' | 'dealing-in'

type Arrival = { incoming_id: string; phase: 'held' | 'flipping-in' }

export const IDLE: Handoff = { phase: 'idle' }

const STOWED: Handoff = { phase: 'stowed' }

const RETURNING: Handoff = { phase: 'returning' }

const AWAY_PHASES: ReadonlySet<Handoff['phase']> = new Set([
  'stowed',
  'returning',
  'turning-up'
] satisfies Away['phase'][])

const RETURN_FLIP_SFX: SfxEffect = { kind: 'sfx', id: 'offer.return-flip' }

const FLIP_IN_SFX: SfxEffect = { kind: 'sfx', id: 'nav.page-forward' }

export function isGradable(session: StudySession): boolean {
  const gradable = lifecycleOf(session) === 'studying' && !isEnding(session)

  return gradable && activeCardOf(session) !== undefined
}

export function isCardAway(handoff: Handoff): handoff is Away {
  return AWAY_PHASES.has(handoff.phase)
}

export function stageOn(
  stage: Stage,
  { session, event, facts }: StageInput,
  landing: Landing
): StageStep {
  if (event.type === 'fling-landed') return flingLanded(stage, session, landing)
  if (event.type === 'deal-in-done') return revealWaiting(stage, session, 'dealing-in')
  if (event.type === 'flip-in-done') return flipInDone(stage)
  if (event.type === 'card-returned') return cardReturned(stage, session)
  if (event.type === 'score-banked') return revealWaiting(stage, session, 'held')

  const started = startedOf(facts)

  if (started !== null && !hasPendingChoice(session)) return dealingIn(stage, session, started)

  return reconciled(stage, session)
}

function flingLanded(stage: Stage, session: StudySession, { held }: Landing): StageStep {
  if (stage.handoff.phase !== 'flinging') return unchanged(stage)

  const incoming = activeCardOf(session)

  if (!isGradable(session) || !incoming) return withHandoff(stage, IDLE, NO_EFFECTS)

  return incomingStep(stage, session, {
    incoming_id: incoming.id,
    phase: held ? 'held' : 'flipping-in'
  })
}

function flipInDone(stage: Stage): StageStep {
  const { phase } = stage.handoff

  if (phase !== 'flipping-in' && phase !== 'turning-up') return unchanged(stage)

  return withHandoff(stage, IDLE, NO_EFFECTS)
}

function cardReturned(stage: Stage, session: StudySession): StageStep {
  if (stage.handoff.phase !== 'returning') return unchanged(stage)

  const active = activeCardOf(session)

  if (!isGradable(session) || !active) return withHandoff(stage, IDLE, NO_EFFECTS)

  const turning = incomingHandoff('turning-up', session, active.id)

  return withHandoff(stage, turning, [RETURN_FLIP_SFX])
}

function dealingIn(stage: Stage, session: StudySession, incoming_id: string): StageStep {
  const dealing = incomingHandoff('dealing-in', session, incoming_id)

  return reconciled({ ...stage, handoff: dealing }, session)
}

function reconciled(stage: Stage, session: StudySession): StageStep {
  const { handoff } = stage

  if (handoff.phase === 'idle') return stowedOnChoice(stage, session)
  if (handoff.phase === 'flinging') return unchanged(stage)
  if (isCardAway(handoff)) return awayReconciled(stage, handoff, session)
  if (!isStudying(session)) return withHandoff(stage, IDLE, NO_EFFECTS)
  if (!isStillIncoming(session, handoff)) return withHandoff(stage, IDLE, NO_EFFECTS)
  if (handoff.phase === 'held' && isEnding(session)) return withHandoff(stage, IDLE, NO_EFFECTS)

  return unchanged(stage)
}

function stowedOnChoice(stage: Stage, session: StudySession): StageStep {
  if (!isGradable(session) || !hasPendingChoice(session)) return unchanged(stage)

  return withHandoff(stage, STOWED, NO_EFFECTS)
}

function awayReconciled(stage: Stage, away: Away, session: StudySession): StageStep {
  if (!isStudying(session) || !activeCardOf(session)) return withHandoff(stage, IDLE, NO_EFFECTS)
  if (away.phase === 'stowed' && !hasPendingChoice(session)) {
    return withHandoff(stage, RETURNING, NO_EFFECTS)
  }
  if (away.phase === 'turning-up' && !isStillIncoming(session, away)) {
    return withHandoff(stage, IDLE, NO_EFFECTS)
  }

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
  incoming_id: string
): Handoff {
  const incoming = activeCardOf(session)
  const side = startingSideOf(session, incoming)

  return { phase, incoming_id, side }
}

function startedOf(facts: readonly SessionFact[]): string | null {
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
