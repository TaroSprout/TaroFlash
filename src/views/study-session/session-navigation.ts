import {
  backFrom,
  categoryFrom,
  closeCategoryFrom,
  dismissFrom,
  editFrom,
  settingsFrom,
  statsFrom,
  stopEditFrom,
  summaryEditFrom,
  type NavStep,
  type SessionPosition
} from './session-position'
import { activeCardOf } from './session-progress'
import type { SummaryCategory } from './session-summary/aggregate'
import type { StudySession } from './study-session'

export type NavIntent =
  | { kind: 'open-settings' }
  | { kind: 'edit' }
  | { kind: 'stop-edit' }
  | { kind: 'back' }
  | { kind: 'dismiss' }
  | { kind: 'leave' }
  | { kind: 'exit' }
  | { kind: 'show-stats' }
  | { kind: 'open-category'; category: SummaryCategory }
  | { kind: 'close-category' }
  | { kind: 'summary-edit'; card_id: number }

type PositionIntent = Extract<
  NavIntent,
  { kind: 'stop-edit' | 'back' | 'dismiss' | 'show-stats' | 'close-category' }
>

type StepFrom = (position: SessionPosition) => NavStep | null

const POSITION_STEPS: Record<PositionIntent['kind'], StepFrom> = {
  'stop-edit': stopEditFrom,
  back: backFrom,
  dismiss: dismissFrom,
  'show-stats': statsFrom,
  'close-category': closeCategoryFrom
}

const LEAVE: NavStep = { leave: true }

const EXIT: NavStep = { exit: true }

export function navStepFor(
  session: StudySession,
  position: SessionPosition,
  idle: boolean,
  intent: NavIntent
): NavStep | null {
  if (intent.kind === 'leave') return LEAVE
  if (intent.kind === 'exit') return EXIT
  if (intent.kind === 'open-settings') return idle ? settingsFrom(position) : null
  if (intent.kind === 'edit') return idle ? editOf(session, position) : null
  if (intent.kind === 'open-category') return categoryFrom(position, session, intent.category)
  if (intent.kind === 'summary-edit') return summaryEditFrom(position, intent.card_id)

  return POSITION_STEPS[intent.kind](position)
}

function editOf(session: StudySession, position: SessionPosition): NavStep | null {
  const active_card_id = activeCardOf(session)?.id

  return editFrom(position, active_card_id)
}
