import {
  backFrom,
  editFrom,
  stopEditFrom,
  type NavStep,
  type SessionPosition
} from './session-position'
import { pouchFrom } from './hand-position'
import { activeCardOf } from './session-progress'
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

type PositionIntent = Extract<
  NavIntent,
  { kind: 'stop-edit' | 'back' | 'dismiss' | 'toggle-pouch' }
>

type StepFrom = (position: SessionPosition) => NavStep | null

const POSITION_STEPS: Record<PositionIntent['kind'], StepFrom> = {
  'stop-edit': stopEditFrom,
  back: backFrom,
  dismiss: backFrom,
  'toggle-pouch': pouchFrom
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
  if (intent.kind === 'edit') return idle ? editOf(session, position) : null

  return POSITION_STEPS[intent.kind](position)
}

function editOf(session: StudySession, position: SessionPosition): NavStep | null {
  const active_card_id = activeCardOf(session)?.id

  return editFrom(position, active_card_id)
}
