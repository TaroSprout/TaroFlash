import { handPositionAfter, type HandStep } from './hand-position'
import type { SliceInput } from './step'
import {
  activeCardOf,
  lifecycleOf,
  type SessionState,
  isRestoring,
  type StudySession
} from '@/composables/study-session'
import type { Handoff } from './session-handoff'
import { isBanking, type ScoreBeat } from './score-beat'
import { isBareStage, isStage } from './study-stage'

export type StudyOverlay = { kind: 'edit'; card_id: string } | { kind: 'pouch'; card_id: string }

type HandOverlay = { kind: 'pouch' }

export type SessionPosition =
  | {
      phase: 'study'
      stage: 'loading' | 'resuming' | 'cover'
      overlay: null
    }
  | { phase: 'study'; stage: 'hand'; overlay: HandOverlay | null }
  | { phase: 'study'; stage: 'studying'; overlay: StudyOverlay | null }
  | { phase: 'summary' }

export type NavStep = { overlay: StudyOverlay | null } | HandStep | { leave: true }

export type PositionHold = { handoff: Handoff; score: ScoreBeat }

type PositionStep = Extract<NavStep, { overlay: StudyOverlay | null } | HandStep>

const SUMMARY_POSITION: SessionPosition = { phase: 'summary' }

export const START_POSITION: SessionPosition = { phase: 'study', stage: 'loading', overlay: null }

export function positionOn(
  position: SessionPosition,
  { session }: Pick<SliceInput, 'session'>,
  hold: PositionHold
): SessionPosition {
  if (isHeld(hold) && isStage(position, 'studying')) return position

  const next = settledPosition(position, session)

  return isSamePosition(position, next) ? position : next
}

function settledPosition(position: SessionPosition, session: StudySession): SessionPosition {
  const state = lifecycleOf(session)

  if (state === 'summary') return SUMMARY_POSITION
  if (state === 'loading' && isRestoring(session)) return studyPosition('resuming', null)

  return studyOn(position, session, state)
}

function isSamePosition(a: SessionPosition, b: SessionPosition): boolean {
  if (a.phase === 'summary' || b.phase === 'summary') return a.phase === b.phase

  return a.stage === b.stage && a.overlay === b.overlay
}

function isHeld({ handoff, score }: PositionHold): boolean {
  return handoff.phase === 'flinging' || isBanking(score)
}

function studyOn(
  position: SessionPosition,
  session: StudySession,
  state: Exclude<SessionState, 'summary'>
): SessionPosition {
  if (state === 'cover' && isStage(position, 'hand')) return position

  const overlay = studyOverlayOf(position)
  const active_card_id = activeCardOf(session)?.id
  const live = liveStudyOverlay(overlay, active_card_id)

  return studyPosition(state, live)
}

export function positionAfter(position: SessionPosition, step: PositionStep): SessionPosition {
  if ('hand' in step || 'pouch' in step) return handPositionAfter(position, step)
  if (position.phase !== 'study' || position.stage === 'hand') return position

  return studyPosition(position.stage, step.overlay)
}

function studyOverlayOf(position: SessionPosition): StudyOverlay | null {
  if (position.phase !== 'study' || position.stage === 'hand') return null

  return position.overlay
}

function studyPosition(
  state: Exclude<SessionState, 'summary'> | 'resuming',
  overlay: StudyOverlay | null
): SessionPosition {
  if (state === 'studying') return { phase: 'study', stage: state, overlay }

  return { phase: 'study', stage: state, overlay: null }
}

function liveStudyOverlay(
  overlay: StudyOverlay | null,
  active_card_id: string | undefined
): StudyOverlay | null {
  return overlay?.card_id === active_card_id ? overlay : null
}

export function backFrom(position: SessionPosition): NavStep {
  if (isStage(position, 'hand')) return { hand: false }

  return { leave: true }
}

export function dismissFrom(position: SessionPosition): NavStep {
  if (studyOverlayOf(position)?.kind === 'pouch') return { overlay: null }

  return backFrom(position)
}

export function editFrom(
  position: SessionPosition,
  active_card_id: string | undefined
): NavStep | null {
  if (!isBareStage(position, 'studying') || active_card_id === undefined) return null

  return { overlay: { kind: 'edit', card_id: active_card_id } }
}

export function stopEditFrom(position: SessionPosition): NavStep | null {
  if (editCardOf(position) === undefined) return null

  return { overlay: null }
}

export function editCardOf(position: SessionPosition): string | undefined {
  if (position.phase !== 'study' || position.overlay?.kind !== 'edit') return undefined

  return position.overlay.card_id
}
