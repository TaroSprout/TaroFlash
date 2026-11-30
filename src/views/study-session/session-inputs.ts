import type { Grade } from 'ts-fsrs'
import {
  categoryViewOf,
  editorFlipStep,
  isBareStudying,
  positionAfter,
  positionOn,
  type NavStep
} from './session-position'
import { navStepFor, type NavIntent } from './session-navigation'
import {
  IDLE,
  announcementSettled,
  flingLanded,
  flipInDone,
  isGradable,
  skipAnnouncements,
  type Handoff,
  type Stage,
  type StageStep
} from './session-handoff'
import { faceSideOf, flipStep, startStep } from './card-flip'
import { NO_EFFECTS } from './session-effects'
import { editFaceStep, type EditFaceIntent } from './card-edit'
import { isSelectionIntent, selectionStep, type SelectionIntent } from './session-selection'
import { answerRequests, isPromptAnswer, promptStep, type PromptIntent } from './session-prompts'
import { scheduleGrade } from './session-grading'
import { indexDecks } from './deck-index'
import { activeCardOf } from './session-progress'
import type { RunnerEffect } from './session-runner'
import type { StudyState, StudyUi } from './session-state'
import type { SessionEvent, SessionRequest, SessionSettlement, StudySession } from './session-types'

export type SessionIntent =
  | { kind: 'start' }
  | { kind: 'flip' }
  | { kind: 'grade'; grade: Grade }
  | NavIntent
  | SelectionIntent
  | EditFaceIntent
  | PromptIntent

export type StudyInput =
  | { type: 'intent'; intent: SessionIntent }
  | { type: 'fling-landed' }
  | { type: 'announcement-settled' }
  | { type: 'flip-in-done' }
  | { type: 'grade-primed'; grade: Grade | null }

export type StudyEvent = StudyInput | SessionSettlement

type StageInput = Extract<StudyInput, { type: 'announcement-settled' | 'flip-in-done' }>

export type InputStep = {
  ui: StudyUi
  requests: readonly SessionEvent[]
  effects: readonly RunnerEffect[]
}

const NO_REQUESTS: readonly SessionEvent[] = []

const STAGE_INPUTS = new Set<string>(['announcement-settled', 'flip-in-done'])

const STARTED: SessionRequest = { type: 'started' }
const LEFT: SessionRequest = { type: 'left' }
const EXITED: SessionRequest = { type: 'exited' }

export function inputStep(state: StudyState, event: StudyEvent, at: Date): InputStep {
  const { session, ui } = state

  if (event.type === 'intent') return intentStep(state, event.intent, at)
  if (event.type === 'fling-landed') return landingStep(state)
  if (event.type === 'grade-primed') return stepped(ui, { primed: event.grade })
  if (isStageInput(event)) return stageInputStep(state, event)
  if (!isPromptAnswer(event)) return requesting(ui, [event])

  const requests = answerRequests(session, event)

  return requesting(ui, requests)
}

function stageInputStep({ session, ui }: StudyState, event: StageInput): InputStep {
  const stage = stageOf(ui)
  const step = stageStepOf(stage, session, event)

  return stepped(ui, step.state, step.effects)
}

function stageStepOf(stage: Stage, session: StudySession, event: StageInput): StageStep {
  if (event.type === 'announcement-settled') return announcementSettled(stage, session)

  return flipInDone(stage)
}

function intentStep(state: StudyState, intent: SessionIntent, at: Date): InputStep {
  const { session, ui } = state

  if (intent.kind === 'grade') return gradeIntentStep(state, intent.grade, at)
  if (intent.kind === 'flip') return flipIntentStep(state)
  if (intent.kind === 'start') return startIntentStep(ui)
  if (intent.kind === 'edit-face') {
    const requests = editFaceStep(session, ui.position, intent)

    return requesting(ui, requests)
  }
  if (intent.kind === 'delete-cards' || intent.kind === 'move-cards') {
    return promptIntentStep(state, intent)
  }
  if (isSelectionIntent(intent)) {
    const step = selectionStep(session, ui.position, intent)

    return stepped(ui, { position: step.state }, step.effects)
  }

  const idle = ui.handoff.phase === 'idle'
  const step = navStepFor(session, ui.position, idle, intent)

  return navStep(state, step)
}

function startIntentStep(ui: StudyUi): InputStep {
  const step = startStep()
  const started = stepped(ui, { flip: step.state }, step.effects)

  return { ...started, requests: [STARTED] }
}

function promptIntentStep({ session, ui }: StudyState, intent: PromptIntent): InputStep {
  if (intent.target.kind === 'active' && ui.handoff.phase !== 'idle') return stepped(ui, {})

  const prompts = promptStep(session, ui.position, intent)

  return stepped(ui, {}, prompts)
}

function flipIntentStep({ session, ui }: StudyState): InputStep {
  if (ui.handoff.phase !== 'idle') return stepped(ui, {})

  if (categoryViewOf(ui.position)?.mode.kind === 'editing') {
    const step = editorFlipStep(ui.position)

    return stepped(ui, { position: step.state }, step.effects)
  }

  const step = flipStep(session, ui.flip)

  return stepped(ui, { flip: step.state }, step.effects)
}

function gradeIntentStep({ session, ui }: StudyState, grade: Grade, at: Date): InputStep {
  const outgoing = activeCardOf(session)
  const idle = ui.handoff.phase === 'idle' && isBareStudying(ui.position)

  if (!idle || !outgoing || !isGradable(session)) return stepped(ui, {})

  const side = faceSideOf(session, ui.flip)
  const handoff: Handoff = { phase: 'flinging', outgoing, side, preview_at: ui.preview_at }
  const flinging = stepped(ui, { handoff, primed: null, flip: null }, [{ kind: 'fling', grade }])

  return { ...flinging, requests: gradedRequests(session, grade, at) }
}

function landingStep({ session, ui }: StudyState): InputStep {
  const stage = stageOf(ui)
  const landed = flingLanded(stage, session)
  const position = positionOn(ui.position, { session }, IDLE)

  return stepped(ui, { ...landed.state, position }, landed.effects)
}

function navStep(state: StudyState, step: NavStep | null): InputStep {
  const { ui } = state

  if (!step) return stepped(ui, {})
  if ('leave' in step) return requesting(ui, [LEFT])
  if ('exit' in step) return requesting(ui, [EXITED])

  const position = positionAfter(ui.position, step)

  if (isBareStudying(position)) return stepped(ui, { position })

  const stage = stageOf(ui)
  const skipped = skipAnnouncements(stage)

  return stepped(ui, { position, ...skipped })
}

function gradedRequests(session: StudySession, grade: Grade, at: Date): SessionRequest[] {
  const card = activeCardOf(session)

  if (!card || session.status !== 'live') return []

  const scheduler = indexDecks(session.decks).schedulerFor(card.deck_id)
  const scheduled = scheduleGrade(card, scheduler, grade, at)

  return [{ type: 'graded', scheduled }]
}

function isStageInput(event: StudyEvent): event is StageInput {
  return STAGE_INPUTS.has(event.type)
}

function stageOf({ handoff, announcements }: StudyUi): Stage {
  return { handoff, announcements }
}

function requesting(ui: StudyUi, requests: readonly SessionEvent[]): InputStep {
  return { ui, requests, effects: NO_EFFECTS }
}

function stepped(
  ui: StudyUi,
  patch: Partial<StudyUi>,
  effects: readonly RunnerEffect[] = NO_EFFECTS
): InputStep {
  const keys = Object.keys(patch) as (keyof StudyUi)[]
  const same = keys.every((key) => patch[key] === ui[key])

  return { ui: same ? ui : { ...ui, ...patch }, requests: NO_REQUESTS, effects }
}
