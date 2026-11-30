import type { Grade } from 'ts-fsrs'
import {
  START_POSITION,
  categoryViewOf,
  editorFlipStep,
  isBareStudying,
  positionAfter,
  positionOn,
  type NavStep,
  type SessionPosition
} from './session-position'
import { navStepFor, type NavIntent } from './session-navigation'
import {
  IDLE,
  announcementSettled,
  flingLanded,
  flingStarted,
  flipInDone,
  gradeInFlight,
  isGradable,
  skipAnnouncements,
  stageOn,
  type Handoff,
  type Stage,
  type StageStep
} from './session-handoff'
import { NO_ANNOUNCEMENTS, type AnnouncementQueue } from './award-announcement'
import { flipOn, flipStep, startStep, type Flip } from './card-flip'
import { previewOn, type PreviewAt } from './rating-preview'
import {
  NO_EFFECTS,
  commandOf,
  type CommandEffect,
  type FlingEffect,
  type SliceInput,
  type SfxEffect,
  type Step
} from './presenter-effects'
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
import type { StudySession } from './session-types'

export type PresentState = {
  session: StudySession
  position: SessionPosition
  handoff: Handoff
  announcements: AnnouncementQueue
  flip: Flip | null
  primed: Grade | null
  preview_at: PreviewAt | null
}

export type SessionIntent =
  | { kind: 'open' }
  | { kind: 'start' }
  | { kind: 'flip' }
  | { kind: 'grade'; grade: Grade }
  | NavIntent
  | SelectionIntent
  | EditFaceIntent
  | PromptIntent

export type PresentInput =
  | ({ type: 'session-changed' } & Pick<SliceInput, 'session' | 'facts' | 'at'>)
  | { type: 'intent'; intent: SessionIntent }
  | { type: 'fling-started'; card_id: number; grade: Grade }
  | { type: 'fling-landed' }
  | { type: 'announcement-settled' }
  | { type: 'flip-in-done' }
  | { type: 'grade-primed'; grade: Grade | null }
  | PromptAnswer

export type PresentEffect = CommandEffect | FlingEffect | SfxEffect | PromptEffect

export type Presented = Step<PresentState, PresentEffect>

type SessionChanged = Extract<PresentInput, { type: 'session-changed' }>

type StageInput = Extract<
  PresentInput,
  { type: 'fling-started' | 'announcement-settled' | 'flip-in-done' }
>

const NO_FACTS: readonly SessionFact[] = []

export function presentFrom(session: StudySession, at: Date): PresentState {
  const input: SliceInput = { session, facts: NO_FACTS, at }
  const position = positionOn(START_POSITION, input)
  const preview_at = previewOn(null, input)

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
  if (input.type === 'fling-landed') return landed(state)
  if (input.type === 'delete-confirmed' || input.type === 'cards-moved') {
    return { state, effects: answerStep(state.session, input) }
  }
  if (input.type === 'grade-primed')
    return { state: { ...state, primed: input.grade }, effects: NO_EFFECTS }

  const step = stageStep(state, input)

  return merged(state, step.state, step.effects)
}

function sessionChanged(state: PresentState, changed: SessionChanged): Presented {
  const { session, facts, at } = changed
  const input: SliceInput = { event: changed, before: state.session, session, facts, at }
  const position = positionOn(state.position, input)
  const current = stageOf(state)
  const stage = stageOn(current, input)
  const flip = flipOn(state.flip, input)
  const preview_at = previewOn(state.preview_at, input)

  return {
    state: { ...state, session, position, ...stage.state, flip, preview_at },
    effects: stage.effects
  }
}

function stageStep(state: PresentState, input: StageInput): StageStep {
  const stage = stageOf(state)

  if (input.type === 'fling-started') {
    return flingStarted(stage, state.session, input.card_id, input.grade)
  }
  if (input.type === 'announcement-settled') return announcementSettled(stage, state.session)

  return flipInDone(stage)
}

function landed(state: PresentState): Presented {
  const stage = stageOf(state)
  const step = flingLanded(stage, state.session)
  const awaiting = step.state.handoff.phase === 'awaiting-grade'
  const patch = awaiting ? { ...step.state, flip: null } : step.state

  return merged(state, patch, step.effects)
}

function intended(state: PresentState, intent: SessionIntent): Presented {
  const { session, position } = state

  if (intent.kind === 'open') return command(state, { type: 'open' })
  if (intent.kind === 'grade') return gradeStep(state, intent.grade)
  if (intent.kind === 'start') {
    const step = startStep()

    return flipped(state, step)
  }
  if (intent.kind === 'flip') return flipIntent(state)
  if (intent.kind === 'edit-face') {
    const effects = editFaceStep(session, position, intent)

    return { state, effects }
  }
  if (intent.kind === 'delete-cards' || intent.kind === 'move-cards') {
    return { state, effects: promptStep(session, position, intent) }
  }
  if (isSelectionIntent(intent)) {
    const step = selectionStep(session, position, intent)

    return merged(state, { position: step.state }, step.effects)
  }

  const idle = state.handoff.phase === 'idle'
  const step = navStepFor(session, position, idle, intent)

  return applyStep(state, step)
}

function flipIntent(state: PresentState): Presented {
  if (categoryViewOf(state.position)?.mode.kind === 'editing') {
    const step = editorFlipStep(state.position)

    return merged(state, { position: step.state }, step.effects)
  }

  const step = flipStep(state.session, state.flip)

  return flipped(state, step)
}

function gradeStep(state: PresentState, grade: Grade): Presented {
  const active_card_id = activeCardOf(state.session)?.id
  const idle = state.handoff.phase === 'idle' && isBareStudying(state.position)

  if (!idle || active_card_id === undefined || !isGradable(state.session, active_card_id)) {
    return { state, effects: NO_EFFECTS }
  }

  return { state, effects: [{ kind: 'fling', grade }] }
}

function applyStep(state: PresentState, step: NavStep | null): Presented {
  if (!step) return { state, effects: NO_EFFECTS }
  if ('leave' in step) return leaveStep(state)
  if ('exit' in step) return command(state, { type: 'exit' })

  const position = positionAfter(state.position, step)
  const moved = { ...state, position }

  if (isBareStudying(position)) return { state: moved, effects: NO_EFFECTS }

  const stage = stageOf(moved)

  return { state: { ...moved, ...skipAnnouncements(stage) }, effects: NO_EFFECTS }
}

function leaveStep(state: PresentState): Presented {
  const graded = gradeInFlight(state.handoff, state.session)
  const leave: PresentEffect = commandOf({ type: 'leave' })

  if (graded.length === 0) return { state, effects: [leave] }

  return { state: { ...state, handoff: IDLE, flip: null }, effects: [...graded, leave] }
}

function command(state: PresentState, session_command: SessionCommand): Presented {
  return { state, effects: [commandOf(session_command)] }
}

function stageOf({ handoff, announcements }: PresentState): Stage {
  return { handoff, announcements }
}

function flipped(state: PresentState, step: Step<Flip | null, PresentEffect>): Presented {
  return merged(state, { flip: step.state }, step.effects)
}

function merged(
  state: PresentState,
  patch: Partial<PresentState>,
  effects: readonly PresentEffect[]
): Presented {
  const keys = Object.keys(patch) as (keyof PresentState)[]
  const same = keys.every((key) => patch[key] === state[key])

  return { state: same ? state : { ...state, ...patch }, effects }
}
