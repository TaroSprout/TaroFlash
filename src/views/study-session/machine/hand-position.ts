import type { NavStep, SessionPosition } from './session-position'
import { isBareStage, isStage } from './study-stage'

export type HandStep = { hand: boolean } | { pouch: boolean }

const HAND_POSITION: SessionPosition = { phase: 'study', stage: 'hand', overlay: null }

const POUCHED_POSITION: SessionPosition = {
  phase: 'study',
  stage: 'hand',
  overlay: { kind: 'pouch' }
}

const COVER_POSITION: SessionPosition = { phase: 'study', stage: 'cover', overlay: null }

export function handPositionAfter(position: SessionPosition, step: HandStep): SessionPosition {
  if ('hand' in step) return step.hand ? dealtFrom(position) : undealtFrom(position)

  return step.pouch ? pouchOpenedFrom(position) : pouchClosedFrom(position)
}

export function pouchFrom(
  position: SessionPosition,
  active_card_id: number | undefined
): NavStep | null {
  if (position.phase !== 'study') return null
  if (position.stage === 'hand') return { pouch: position.overlay === null }
  if (position.stage !== 'studying') return null
  if (position.overlay?.kind === 'pouch') return { overlay: null }
  if (position.overlay !== null || active_card_id === undefined) return null

  return { overlay: { kind: 'pouch', card_id: active_card_id } }
}

function dealtFrom(position: SessionPosition): SessionPosition {
  return isBareStage(position, 'cover') ? HAND_POSITION : position
}

function undealtFrom(position: SessionPosition): SessionPosition {
  return isStage(position, 'hand') ? COVER_POSITION : position
}

function pouchOpenedFrom(position: SessionPosition): SessionPosition {
  return isStage(position, 'hand') ? POUCHED_POSITION : position
}

function pouchClosedFrom(position: SessionPosition): SessionPosition {
  return isStage(position, 'hand') ? HAND_POSITION : position
}
