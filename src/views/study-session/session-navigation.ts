import {
  backFrom,
  dismissFrom,
  editFrom,
  stopEditFrom,
  type NavStep,
  type SessionPosition
} from './session-position'
import { pouchFrom } from './hand-position'
import { activeCardOf } from './session-progress'
import { isStage } from './study-stage'
import type { StudySession } from './session-types'

export type NavIntent =
  | { kind: 'deal' }
  | { kind: 'edit' }
  | { kind: 'stop-edit' }
  | { kind: 'back' }
  | { kind: 'dismiss' }
  | { kind: 'leave' }
  | { kind: 'exit' }
  | { kind: 'toggle-pouch' }

type PositionIntent = Extract<NavIntent, { kind: 'stop-edit' | 'back' | 'dismiss' }>

type StepFrom = (position: SessionPosition) => NavStep | null

type ActiveStepFrom = (
  position: SessionPosition,
  active_card_id: number | undefined
) => NavStep | null

const POSITION_STEPS: Record<PositionIntent['kind'], StepFrom> = {
  'stop-edit': stopEditFrom,
  back: backFrom,
  dismiss: dismissFrom
}

const LEAVE: NavStep = { leave: true }

const EXIT: NavStep = { exit: true }

const DEAL: NavStep = { hand: true }

export function navStepFor(
  session: StudySession,
  position: SessionPosition,
  idle: boolean,
  intent: NavIntent
): NavStep | null {
  if (intent.kind === 'leave') return LEAVE
  if (intent.kind === 'exit') return EXIT
  if (intent.kind === 'deal') return idle ? DEAL : null
  if (intent.kind === 'edit') return idle ? activeStepOf(session, position, editFrom) : null
  if (intent.kind === 'toggle-pouch')
    return idle || isStage(position, 'hand') ? activeStepOf(session, position, pouchFrom) : null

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
