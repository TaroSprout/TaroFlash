import {
  backFrom,
  dismissFrom,
  editFrom,
  stopEditFrom,
  type NavStep,
  type SessionPosition
} from './session-position'
import { pouchFrom } from './hand-position'
import { activeCardOf, type StudySession } from '@/composables/study-session'
import { isStage } from './study-stage'
import type { NavIntent } from './study-events'

export type NavReadiness = { card: boolean; pouch: boolean }

type PositionIntent = Extract<NavIntent, { kind: 'stop-edit' | 'back' | 'dismiss' }>

type StepFrom = (position: SessionPosition) => NavStep | null

type ActiveStepFrom = (
  position: SessionPosition,
  active_card_id: string | undefined
) => NavStep | null

const POSITION_STEPS: Record<PositionIntent['kind'], StepFrom> = {
  'stop-edit': stopEditFrom,
  back: backFrom,
  dismiss: dismissFrom
}

const LEAVE: NavStep = { leave: true }

const DEAL: NavStep = { hand: true }

export function navStepFor(
  session: StudySession,
  position: SessionPosition,
  ready: NavReadiness,
  intent: NavIntent
): NavStep | null {
  if (intent.kind === 'leave') return LEAVE
  if (intent.kind === 'deal') return ready.card ? DEAL : null
  if (intent.kind === 'edit') return ready.card ? activeStepOf(session, position, editFrom) : null
  if (intent.kind === 'toggle-pouch')
    return ready.pouch || isStage(position, 'hand')
      ? activeStepOf(session, position, pouchFrom)
      : null

  return POSITION_STEPS[intent.kind](position)
}

function activeStepOf(
  session: StudySession,
  position: SessionPosition,
  stepFrom: ActiveStepFrom
): NavStep | null {
  const active_card_id = activeCardOf(session)?.id

  return stepFrom(position, active_card_id)
}
