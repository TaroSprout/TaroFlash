import { startingSideOf } from './card-flip'
import { activeCardOf, isEnding, lifecycleOf, type StudyCard } from './session-progress'
import type { FaceSide } from './session-record-types'
import type { PreviewAt } from './rating-preview'
import type { StudySession } from './session-types'
import { NO_EFFECTS, type SliceInput, type SfxEffect, type Step } from './session-effects'

export type Handoff =
  | { phase: 'idle' }
  | { phase: 'flinging'; outgoing: StudyCard; side: FaceSide; preview_at: PreviewAt | null }
  | { phase: 'flipping-in'; incoming_id: number; side: FaceSide }

export type Stage = { handoff: Handoff }

export type StageStep = Step<Stage, SfxEffect>

type Incoming = Extract<Handoff, { incoming_id: number }>

type StageInput = Pick<SliceInput, 'session'>

export const IDLE: Handoff = { phase: 'idle' }

const FLIP_IN_SFX: SfxEffect = { kind: 'sfx', id: 'nav.page-forward' }

export function isGradable(session: StudySession): boolean {
  const gradable = lifecycleOf(session) === 'studying' && !isEnding(session)

  return gradable && activeCardOf(session) !== undefined
}

export function flingLanded(stage: Stage, session: StudySession): StageStep {
  if (stage.handoff.phase !== 'flinging') return unchanged(stage)

  const incoming = activeCardOf(session)

  if (!isGradable(session) || !incoming) return withHandoff(stage, IDLE, NO_EFFECTS)

  return revealIncoming(stage, session, incoming.id)
}

export function stageOn(stage: Stage, input: StageInput): StageStep {
  const { handoff } = stage

  if (handoff.phase === 'idle' || handoff.phase === 'flinging') return unchanged(stage)
  if (!isStudying(input.session)) return withHandoff(stage, IDLE, NO_EFFECTS)
  if (!isStillIncoming(input.session, handoff)) return withHandoff(stage, IDLE, NO_EFFECTS)

  return unchanged(stage)
}

export function flipInDone(stage: Stage): StageStep {
  if (stage.handoff.phase !== 'flipping-in') return unchanged(stage)

  return withHandoff(stage, IDLE, NO_EFFECTS)
}

function revealIncoming(stage: Stage, session: StudySession, incoming_id: number): StageStep {
  const incoming = activeCardOf(session)
  const side = startingSideOf(session, incoming)
  const flipping: Handoff = { phase: 'flipping-in', incoming_id, side }

  return withHandoff(stage, flipping, [FLIP_IN_SFX])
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
