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
import { isAwardFact, type SessionFact } from './session-facts'
import type { StudySession } from './study-session'
import type { PresentEffect, PresentState, Presented } from './session-presenter'

export type Handoff =
  | { phase: 'idle' }
  | { phase: 'flinging'; card_id: number; grade: Grade }
  | { phase: 'awaiting-grade' }
  | { phase: 'announcing'; incoming_id: number }
  | { phase: 'flipping-in'; incoming_id: number; side: FaceSide }

export type SessionArrival = {
  session: StudySession
  facts: readonly SessionFact[]
  rewarding: boolean
  at: Date
}

type Incoming = Extract<Handoff, { incoming_id: number }>

export const IDLE: Handoff = { phase: 'idle' }

const AWAITING_GRADE: Handoff = { phase: 'awaiting-grade' }

const NO_EFFECTS: readonly PresentEffect[] = []

const FLIP_IN_SFX: PresentEffect = { kind: 'sfx', id: 'nav.page-forward' }

export function isGradable(session: StudySession, card_id: number): boolean {
  const gradable = lifecycleOf(session) === 'studying' && !isEnding(session)

  return gradable && activeCardOf(session)?.id === card_id
}

export function flingStarted(state: PresentState, card_id: number, grade: Grade): Presented {
  if (state.handoff.phase !== 'idle' || !isGradable(state.session, card_id)) return unchanged(state)

  return {
    state: { ...state, handoff: { phase: 'flinging', card_id, grade } },
    effects: NO_EFFECTS
  }
}

export function flingLanded(state: PresentState): Presented {
  const { handoff, session } = state

  if (handoff.phase !== 'flinging') return unchanged(state)
  if (!isGradable(session, handoff.card_id)) return withHandoff(state, IDLE, NO_EFFECTS)

  const grade: PresentEffect = {
    kind: 'command',
    command: { type: 'grade', rating: handoff.grade }
  }

  return withHandoff({ ...state, flip: null }, AWAITING_GRADE, [grade])
}

export function handoffOn(state: PresentState, arrival: SessionArrival): Presented {
  const announcements = announcementsOn(state.announcements, arrival)
  const arrived = { ...state, session: arrival.session, announcements }
  const { handoff } = state

  if (handoff.phase === 'idle') return unchanged(arrived)
  if (!isStudying(arrival.session)) return withHandoff(arrived, IDLE, NO_EFFECTS)
  if (handoff.phase === 'flinging') return unchanged(arrived)
  if (handoff.phase === 'awaiting-grade') return gradeArrived(arrived, arrival)
  if (!isStillIncoming(arrival.session, handoff)) return withHandoff(arrived, IDLE, NO_EFFECTS)

  return unchanged(arrived)
}

export function announcementSettled(state: PresentState): Presented {
  const announcements = settleAnnouncement(state.announcements)
  const settled = { ...state, announcements }
  const { handoff } = state

  if (handoff.phase !== 'announcing') return unchanged(settled)

  return revealIncoming(settled, handoff.incoming_id)
}

export function flipInDone(state: PresentState): Presented {
  if (state.handoff.phase !== 'flipping-in') return unchanged(state)

  return withHandoff(state, IDLE, NO_EFFECTS)
}

export function skipAnnouncements(state: PresentState): PresentState {
  const idle = state.handoff.phase === 'flinging' ? state.handoff : IDLE

  return { ...state, handoff: idle, announcements: NO_ANNOUNCEMENTS }
}

export function gradeInFlight(state: PresentState): readonly PresentEffect[] {
  const { handoff } = state

  if (handoff.phase !== 'flinging' || !isGradable(state.session, handoff.card_id)) return NO_EFFECTS

  return [{ kind: 'command', command: { type: 'grade', rating: handoff.grade } }]
}

function gradeArrived(state: PresentState, { session, facts }: SessionArrival): Presented {
  const incoming_id = activeCardOf(session)?.id
  const served = facts.some((fact) => fact.kind === 'card-served' && fact.card_id === incoming_id)

  if (incoming_id === undefined || !served) return withHandoff(state, IDLE, NO_EFFECTS)

  return revealIncoming(state, incoming_id)
}

function revealIncoming(state: PresentState, incoming_id: number): Presented {
  if (state.announcements.queue.length > 0) {
    return withHandoff(state, { phase: 'announcing', incoming_id }, NO_EFFECTS)
  }

  const incoming = activeCardOf(state.session)
  const side = startingSideOf(state.session, incoming)
  const flipping: Handoff = { phase: 'flipping-in', incoming_id, side }

  return withHandoff(state, flipping, [FLIP_IN_SFX])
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

function withHandoff(
  state: PresentState,
  handoff: Handoff,
  effects: readonly PresentEffect[]
): Presented {
  return { state: { ...state, handoff }, effects }
}

function unchanged(state: PresentState): Presented {
  return { state, effects: NO_EFFECTS }
}
