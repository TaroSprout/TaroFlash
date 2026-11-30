import type { Grade } from 'ts-fsrs'
import {
  START_POSITION,
  backFrom,
  categoryFrom,
  categoryViewOf,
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
import { isSelectionIntent, selectionStep, type SelectionIntent } from './session-category'
import { activeCardOf, entryOf, recordOf } from './session-progress'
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
  | { kind: 'save-card'; card_id: number; values: Partial<Card> }
  | { kind: 'delete-cards'; card_ids: number[] }
  | { kind: 'cards-moved'; card_ids: number[] }

export type PresentInput =
  | ({ type: 'session-changed' } & SessionArrival)
  | { type: 'intent'; intent: SessionIntent }
  | { type: 'fling-started'; card_id: number; grade: Grade }
  | { type: 'fling-landed' }
  | { type: 'announcement-settled' }
  | { type: 'flip-in-done' }
  | { type: 'grade-primed'; grade: Grade | null }

export type PresentEffect =
  | { kind: 'command'; command: SessionCommand }
  | { kind: 'fling'; grade: Grade }
  | { kind: 'sfx'; id: SfxRole }

export type Presented = {
  state: PresentState
  effects: readonly PresentEffect[]
}

type CardWriteIntent = Extract<
  SessionIntent,
  { kind: 'save-card' | 'delete-cards' | 'cards-moved' }
>

type RoutedIntentKind = CardWriteIntent['kind'] | SelectionIntent['kind'] | 'open'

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

const LEAVE: NavStep = { leave: true }

const EXIT: NavStep = { exit: true }

export function presentFrom(session: StudySession, at: Date): PresentState {
  const position = positionOn(START_POSITION, session, session)
  const preview_at = previewAtOn(null, session, session, at)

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
  if (input.type === 'grade-primed')
    return { state: { ...state, primed: input.grade }, effects: NO_EFFECTS }

  return flipInDone(state)
}

function sessionChanged(state: PresentState, arrival: SessionArrival): Presented {
  const position = positionOn(state.position, state.session, arrival.session)
  const preview_at = previewAtOn(state.preview_at, state.session, arrival.session, arrival.at)

  return handoffOn({ ...state, position, preview_at }, arrival)
}

function previewAtOn(
  preview_at: PreviewAt | null,
  before: StudySession,
  after: StudySession,
  at: Date
): PreviewAt | null {
  const active = activeCardOf(after)

  if (!active) return null
  if (preview_at?.card_id === active.id && activeEntryOf(before) === activeEntryOf(after)) {
    return preview_at
  }

  return { card_id: active.id, at }
}

function activeEntryOf(session: StudySession) {
  const record = recordOf(session)
  const active = activeCardOf(session)

  return record && active ? entryOf(record, active.id) : undefined
}

function intended(state: PresentState, intent: SessionIntent): Presented {
  if (intent.kind === 'open') return command(state, { type: 'open' })
  if (intent.kind === 'grade') return gradeStep(state, intent.grade)
  if (intent.kind === 'start') return startStep(state)
  if (intent.kind === 'flip') return flipStep(state)
  if (
    intent.kind === 'save-card' ||
    intent.kind === 'delete-cards' ||
    intent.kind === 'cards-moved'
  ) {
    return cardWriteStep(state, intent)
  }
  if (isSelectionIntent(intent)) {
    const category = categoryViewOf(state.position)

    return selectionStep(state, category, intent)
  }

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

function cardWriteStep(state: PresentState, intent: CardWriteIntent): Presented {
  if (intent.kind === 'save-card') {
    return command(state, { type: 'save-card', card_id: intent.card_id, values: intent.values })
  }
  if (intent.kind === 'delete-cards') {
    return command(state, { type: 'delete-cards', card_ids: intent.card_ids })
  }

  const effects = intent.card_ids.map(
    (card_id): PresentEffect => ({ kind: 'command', command: { type: 'card-removed', card_id } })
  )

  return { state, effects }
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
