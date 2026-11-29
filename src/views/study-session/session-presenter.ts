import {
  START_POSITION,
  backFrom,
  browsingFrom,
  categoryFrom,
  closeCategoryFrom,
  dismissFrom,
  editFrom,
  positionAfter,
  positionOn,
  selectingFrom,
  settingsFrom,
  statsFrom,
  stopEditFrom,
  summaryEditFrom,
  type NavStep,
  type SessionPosition
} from './session-position'
import { activeCardOf } from './session-progress'
import type { SessionCommand } from './session-engine'
import type { StudySession } from './study-session'
import type { SummaryCategory } from './session-summary/aggregate'

export type PresentState = {
  session: StudySession
  position: SessionPosition
}

export type SessionIntent =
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
  | { kind: 'enter-selection' }
  | { kind: 'exit-selection' }
  | { kind: 'summary-edit'; card_id: number }

export type PresentInput =
  | { type: 'session-changed'; session: StudySession }
  | { type: 'intent'; intent: SessionIntent }

export type PresentEffect = { kind: 'command'; command: SessionCommand }

export type Presented = {
  state: PresentState
  effects: readonly PresentEffect[]
}

type SimpleIntent = Exclude<
  SessionIntent,
  { kind: 'edit' | 'open-category' | 'summary-edit' | 'leave' | 'exit' }
>

type StepFrom = (position: SessionPosition) => NavStep | null

const POSITION_STEPS: Record<SimpleIntent['kind'], StepFrom> = {
  'open-settings': settingsFrom,
  'stop-edit': stopEditFrom,
  back: backFrom,
  dismiss: dismissFrom,
  'show-stats': statsFrom,
  'close-category': closeCategoryFrom,
  'enter-selection': selectingFrom,
  'exit-selection': browsingFrom
}

const NO_EFFECTS: readonly PresentEffect[] = []

export function presentFrom(session: StudySession): PresentState {
  const position = positionOn(START_POSITION, session, session)

  return { session, position }
}

export function present(state: PresentState, input: PresentInput): Presented {
  if (input.type === 'session-changed') return sessionChanged(state, input.session)

  const step = stepFor(state, input.intent)

  return applyStep(state, step)
}

function sessionChanged(state: PresentState, session: StudySession): Presented {
  const position = positionOn(state.position, state.session, session)

  return { state: { ...state, session, position }, effects: NO_EFFECTS }
}

function stepFor(state: PresentState, intent: SessionIntent): NavStep | null {
  const at = state.position

  if (intent.kind === 'leave') return { leave: true }
  if (intent.kind === 'exit') return { exit: true }
  if (intent.kind === 'edit') return editStep(state)
  if (intent.kind === 'open-category') return categoryFrom(at, intent.category)
  if (intent.kind === 'summary-edit') return summaryEditFrom(at, intent.card_id)

  return POSITION_STEPS[intent.kind](at)
}

function editStep(state: PresentState): NavStep | null {
  const active_card_id = activeCardOf(state.session)?.id

  return editFrom(state.position, active_card_id)
}

function applyStep(state: PresentState, step: NavStep | null): Presented {
  if (!step) return { state, effects: NO_EFFECTS }
  if ('leave' in step) return command(state, { type: 'leave' })
  if ('exit' in step) return command(state, { type: 'exit' })

  const position = positionAfter(state.position, step)

  return { state: { ...state, position }, effects: NO_EFFECTS }
}

function command(state: PresentState, session_command: SessionCommand): Presented {
  return { state, effects: [{ kind: 'command', command: session_command }] }
}
