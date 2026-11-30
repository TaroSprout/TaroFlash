import type { Grade } from 'ts-fsrs'
import {
  NO_ANNOUNCEMENTS,
  enqueueAwards,
  settleAnnouncement,
  type AnnouncementQueue
} from './award-announcement'
import { startingSideOf } from './card-flip'
import { activeCardOf, isEnding, lifecycleOf } from './session-progress'
import type { FaceSide } from './session-record'
import { isAwardFact } from './session-facts'
import type { StudySession } from './study-session'
import {
  NO_EFFECTS,
  type CommandEffect,
  type SessionArrival,
  type SfxEffect,
  type Step
} from './presenter-effects'

export type Handoff =
  | { phase: 'idle' }
  | { phase: 'flinging'; card_id: number; grade: Grade }
  | { phase: 'awaiting-grade' }
  | { phase: 'announcing'; incoming_id: number }
  | { phase: 'flipping-in'; incoming_id: number; side: FaceSide }

export type Stage = { handoff: Handoff; announcements: AnnouncementQueue }

export type StageStep = Step<Stage, CommandEffect | SfxEffect>

type Incoming = Extract<Handoff, { incoming_id: number }>

export const IDLE: Handoff = { phase: 'idle' }

const AWAITING_GRADE: Handoff = { phase: 'awaiting-grade' }

const FLIP_IN_SFX: SfxEffect = { kind: 'sfx', id: 'nav.page-forward' }

export function isGradable(session: StudySession, card_id: number): boolean {
  const gradable = lifecycleOf(session) === 'studying' && !isEnding(session)

  return gradable && activeCardOf(session)?.id === card_id
}

export function flingStarted(
  stage: Stage,
  session: StudySession,
  card_id: number,
  grade: Grade
): StageStep {
  if (stage.handoff.phase !== 'idle' || !isGradable(session, card_id)) return unchanged(stage)

  return withHandoff(stage, { phase: 'flinging', card_id, grade }, NO_EFFECTS)
}

export function flingLanded(stage: Stage, session: StudySession): StageStep {
  const { handoff } = stage

  if (handoff.phase !== 'flinging') return unchanged(stage)
  if (!isGradable(session, handoff.card_id)) return withHandoff(stage, IDLE, NO_EFFECTS)

  const grade = gradeCommand(handoff.grade)

  return withHandoff(stage, AWAITING_GRADE, [grade])
}

export function stageOn(stage: Stage, arrival: SessionArrival): StageStep {
  const announcements = announcementsOn(stage.announcements, arrival)
  const arrived = { ...stage, announcements }
  const { handoff } = stage

  if (handoff.phase === 'idle') return unchanged(arrived)
  if (!isStudying(arrival.session)) return withHandoff(arrived, IDLE, NO_EFFECTS)
  if (handoff.phase === 'flinging') return unchanged(arrived)
  if (handoff.phase === 'awaiting-grade') return gradeArrived(arrived, arrival)
  if (!isStillIncoming(arrival.session, handoff)) return withHandoff(arrived, IDLE, NO_EFFECTS)

  return unchanged(arrived)
}

export function announcementSettled(stage: Stage, session: StudySession): StageStep {
  const announcements = settleAnnouncement(stage.announcements)
  const settled = { ...stage, announcements }
  const { handoff } = stage

  if (handoff.phase !== 'announcing') return unchanged(settled)

  return revealIncoming(settled, session, handoff.incoming_id)
}

export function flipInDone(stage: Stage): StageStep {
  if (stage.handoff.phase !== 'flipping-in') return unchanged(stage)

  return withHandoff(stage, IDLE, NO_EFFECTS)
}

export function skipAnnouncements(stage: Stage): Stage {
  const idle = stage.handoff.phase === 'flinging' ? stage.handoff : IDLE

  return { handoff: idle, announcements: NO_ANNOUNCEMENTS }
}

export function gradeInFlight(handoff: Handoff, session: StudySession): readonly CommandEffect[] {
  if (handoff.phase !== 'flinging' || !isGradable(session, handoff.card_id)) return NO_EFFECTS

  return [gradeCommand(handoff.grade)]
}

function gradeArrived(stage: Stage, { session, facts }: SessionArrival): StageStep {
  const incoming_id = activeCardOf(session)?.id
  const served = facts.some((fact) => fact.kind === 'card-served' && fact.card_id === incoming_id)

  if (incoming_id === undefined || !served) return withHandoff(stage, IDLE, NO_EFFECTS)

  return revealIncoming(stage, session, incoming_id)
}

function revealIncoming(stage: Stage, session: StudySession, incoming_id: number): StageStep {
  if (stage.announcements.queue.length > 0) {
    return withHandoff(stage, { phase: 'announcing', incoming_id }, NO_EFFECTS)
  }

  const incoming = activeCardOf(session)
  const side = startingSideOf(session, incoming)
  const flipping: Handoff = { phase: 'flipping-in', incoming_id, side }

  return withHandoff(stage, flipping, [FLIP_IN_SFX])
}

function announcementsOn(
  announcements: AnnouncementQueue,
  { session, facts, rewarding }: SessionArrival
): AnnouncementQueue {
  if (!isStudying(session)) return NO_ANNOUNCEMENTS
  if (!rewarding) return announcements

  const awards = facts.filter(isAwardFact)

  return enqueueAwards(announcements, awards)
}

function isStudying(session: StudySession): boolean {
  return lifecycleOf(session) === 'studying'
}

function isStillIncoming(session: StudySession, handoff: Incoming): boolean {
  return activeCardOf(session)?.id === handoff.incoming_id
}

function gradeCommand(rating: Grade): CommandEffect {
  return { kind: 'command', command: { type: 'grade', rating } }
}

function withHandoff(
  stage: Stage,
  handoff: Handoff,
  effects: readonly (CommandEffect | SfxEffect)[]
): StageStep {
  return { state: { ...stage, handoff }, effects }
}

function unchanged(stage: Stage): StageStep {
  return { state: stage, effects: NO_EFFECTS }
}
