import type { Grade } from 'ts-fsrs'
import {
  START_POSITION,
  backFrom,
  categoryFrom,
  closeCategoryFrom,
  dismissFrom,
  editFrom,
  isBareStudying,
  positionAfter,
  positionOn,
  settingsFrom,
  statsFrom,
  stopEditFrom,
  summaryEditFrom,
  type NavStep,
  type SessionPosition
} from './session-position'
import {
  IDLE,
  announcementSettled,
  flingLanded,
  flingStarted,
  flipInDone,
  gradeInFlight,
  handoffOn,
  isGradable,
  skipAnnouncements,
  type Handoff,
  type SessionArrival
} from './session-handoff'
import { NO_ANNOUNCEMENTS, type AnnouncementQueue } from './award-announcement'
import { flipStep, startStep, type Flip } from './card-flip'
import { editFaceStep, type EditFaceIntent } from './card-edit'
import { isSelectionIntent, selectionStep, type SelectionIntent } from './session-selection'
import {
  answerStep,
  promptStep,
  type PromptAnswer,
  type PromptEffect,
  type PromptIntent
} from './session-prompts'
import { activeCardOf } from './session-progress'
import type { SessionFact } from './session-facts'
import type { SessionCommand } from './session-engine'
import type { StudySession } from './study-session'
import type { SummaryCategory } from './session-summary/aggregate'
import type { SfxRole } from '@/sfx/roles'

export type PresentState = {
  session: StudySession
  position: SessionPosition
  handoff: Handoff
  announcements: AnnouncementQueue
  flip: Flip | null
  primed: Grade | null
  preview_at: PreviewAt | null
}

export type PreviewAt = { card_id: number; at: Date }

export type SessionIntent =
  | { kind: 'open' }
  | { kind: 'start' }
  | { kind: 'flip' }
  | { kind: 'grade'; grade: Grade }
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
  | SelectionIntent
  | { kind: 'summary-edit'; card_id: number }
  | EditFaceIntent
  | PromptIntent

export type PresentInput =
  | ({ type: 'session-changed' } & SessionArrival)
  | { type: 'intent'; intent: SessionIntent }
  | { type: 'fling-started'; card_id: number; grade: Grade }
  | { type: 'fling-landed' }
  | { type: 'announcement-settled' }
  | { type: 'flip-in-done' }
  | { type: 'grade-primed'; grade: Grade | null }
  | PromptAnswer

export type PresentEffect =
  | { kind: 'command'; command: SessionCommand }
  | { kind: 'fling'; grade: Grade }
  | { kind: 'sfx'; id: SfxRole }
  | PromptEffect

export type Presented = {
  state: PresentState
  effects: readonly PresentEffect[]
}

type RoutedIntentKind = PromptIntent['kind'] | SelectionIntent['kind'] | 'open' | 'edit-face'

type SimpleIntent = Exclude<
  SessionIntent,
  {
    kind:
      | RoutedIntentKind
      | 'start'
      | 'flip'
      | 'grade'
      | 'open-settings'
      | 'edit'
      | 'open-category'
      | 'summary-edit'
      | 'leave'
      | 'exit'
  }
>

type StepFrom = (position: SessionPosition) => NavStep | null

const POSITION_STEPS: Record<SimpleIntent['kind'], StepFrom> = {
  'stop-edit': stopEditFrom,
  back: backFrom,
  dismiss: dismissFrom,
  'show-stats': statsFrom,
  'close-category': closeCategoryFrom
}

const NO_EFFECTS: readonly PresentEffect[] = []

const NO_FACTS: readonly SessionFact[] = []

const LEAVE: NavStep = { leave: true }

const EXIT: NavStep = { exit: true }

export function presentFrom(session: StudySession, at: Date): PresentState {
  const position = positionOn(START_POSITION, session)
  const preview_at = previewAtOn(null, session, NO_FACTS, at)

  return {
    session,
    position,
    handoff: IDLE,
    announcements: NO_ANNOUNCEMENTS,
    flip: null,
    primed: null,
    preview_at
  }
}

export function present(state: PresentState, input: PresentInput): Presented {
  if (input.type === 'session-changed') return sessionChanged(state, input)
  if (input.type === 'intent') return intended(state, input.intent)
  if (input.type === 'fling-started') return flingStarted(state, input.card_id, input.grade)
  if (input.type === 'fling-landed') return flingLanded(state)
  if (input.type === 'announcement-settled') return announcementSettled(state)
  if (input.type === 'delete-confirmed' || input.type === 'cards-moved') {
    return answerStep(state, input)
  }
  if (input.type === 'grade-primed')
    return { state: { ...state, primed: input.grade }, effects: NO_EFFECTS }

  return flipInDone(state)
}

function sessionChanged(state: PresentState, arrival: SessionArrival): Presented {
  const position = positionOn(state.position, arrival.session)
  const preview_at = previewAtOn(state.preview_at, arrival.session, arrival.facts, arrival.at)

  return handoffOn({ ...state, position, preview_at }, arrival)
}

function previewAtOn(
  preview_at: PreviewAt | null,
  session: StudySession,
  facts: readonly SessionFact[],
  at: Date
): PreviewAt | null {
  const active = activeCardOf(session)

  if (!active) return null
  if (preview_at?.card_id === active.id && !isServed(facts, active.id)) return preview_at

  return { card_id: active.id, at }
}

function isServed(facts: readonly SessionFact[], card_id: number): boolean {
  return facts.some((fact) => fact.kind === 'card-served' && fact.card_id === card_id)
}

function intended(state: PresentState, intent: SessionIntent): Presented {
  if (intent.kind === 'open') return command(state, { type: 'open' })
  if (intent.kind === 'grade') return gradeStep(state, intent.grade)
  if (intent.kind === 'start') return startStep(state)
  if (intent.kind === 'flip') return flipStep(state)
  if (intent.kind === 'edit-face') return editFaceStep(state, intent)
  if (intent.kind === 'delete-cards' || intent.kind === 'move-cards') {
    return promptStep(state, intent)
  }
  if (isSelectionIntent(intent)) return selectionStep(state, intent)

  const step = stepFor(state, intent)

  return applyStep(state, step)
}

function gradeStep(state: PresentState, grade: Grade): Presented {
  const active_card_id = activeCardOf(state.session)?.id
  const idle = state.handoff.phase === 'idle' && isBareStudying(state.position)

  if (!idle || active_card_id === undefined || !isGradable(state.session, active_card_id)) {
    return { state, effects: NO_EFFECTS }
  }

  return { state, effects: [{ kind: 'fling', grade }] }
}

function stepFor(
  state: PresentState,
  intent: Exclude<SessionIntent, { kind: RoutedIntentKind | 'grade' | 'start' | 'flip' }>
) {
  const at = state.position

  if (intent.kind === 'leave') return LEAVE
  if (intent.kind === 'exit') return EXIT
  if (intent.kind === 'open-settings') return settingsStep(state)
  if (intent.kind === 'edit') return editStep(state)
  if (intent.kind === 'open-category') return categoryFrom(at, state.session, intent.category)
  if (intent.kind === 'summary-edit') return summaryEditFrom(at, intent.card_id)

  return POSITION_STEPS[intent.kind](at)
}

function settingsStep(state: PresentState): NavStep | null {
  if (state.handoff.phase !== 'idle') return null

  return settingsFrom(state.position)
}

function editStep(state: PresentState): NavStep | null {
  const active_card_id = activeCardOf(state.session)?.id

  if (state.handoff.phase !== 'idle') return null

  return editFrom(state.position, active_card_id)
}

function applyStep(state: PresentState, step: NavStep | null): Presented {
  if (!step) return { state, effects: NO_EFFECTS }
  if ('leave' in step) return leaveStep(state)
  if ('exit' in step) return command(state, { type: 'exit' })

  const position = positionAfter(state.position, step)
  const moved = { ...state, position }

  if (isBareStudying(position)) return { state: moved, effects: NO_EFFECTS }

  return { state: skipAnnouncements(moved), effects: NO_EFFECTS }
}

function leaveStep(state: PresentState): Presented {
  const graded = gradeInFlight(state)
  const leave: PresentEffect = { kind: 'command', command: { type: 'leave' } }

  if (graded.length === 0) return { state, effects: [leave] }

  return { state: { ...state, handoff: IDLE, flip: null }, effects: [...graded, leave] }
}

function command(state: PresentState, session_command: SessionCommand): Presented {
  return { state, effects: [{ kind: 'command', command: session_command }] }
}
