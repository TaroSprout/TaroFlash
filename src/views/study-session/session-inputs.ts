import type { Grade } from 'ts-fsrs'
import type { HandCharges, HandKey, SlottedKey } from '@shared/powerups'
import {
  categoryStepFrom,
  categoryViewOf,
  positionAfter,
  positionOn,
  type NavStep
} from './session-position'
import { isBareStage, isStage } from './study-stage'
import { navStepFor, type NavIntent } from './session-navigation'
import {
  IDLE,
  flingLanded,
  flipInDone,
  isGradable,
  type Handoff,
  type Stage
} from './session-handoff'
import { faceSideOf, flipStep, startStep } from './card-flip'
import { NO_EFFECTS } from './session-effects'
import { editFaceStep, type EditFaceIntent } from './card-edit'
import { isCategoryIntent, type CategoryAction, type CategoryIntent } from './category-view'
import { answerRequests, isPromptAnswer, promptStep, type PromptIntent } from './session-prompts'
import { scheduleGrade } from './session-grading'
import { indexDecks } from './deck-index'
import { activeCardOf } from './session-progress'
import { isHandIntent, isOfferOpen, type HandIntent } from './session-hand-play'
import type { RunnerEffect } from './session-runner'
import { isPayoutInput, payoutAfter, payoutAt } from './payout-beat'
import { isScoreInput, scoreAfter } from './score-beat'
import type { StudyContext, StudyState, StudyUi } from './session-state'
import type {
  LoadoutWaitEffect,
  PayoutInput,
  ScoreInput,
  SessionEvent,
  SessionRequest,
  SessionSettlement,
  StudySession
} from './session-types'

export type SessionIntent =
  | { kind: 'start' }
  | { kind: 'flip' }
  | { kind: 'grade'; grade: Grade }
  | NavIntent
  | CategoryIntent
  | EditFaceIntent
  | PromptIntent
  | HandIntent

export type StudyInput =
  | { type: 'intent'; intent: SessionIntent }
  | { type: 'fling-landed' }
  | { type: 'flip-in-done' }
  | { type: 'grade-primed'; grade: Grade | null }
  | PayoutInput
  | ScoreInput

export type StudyEvent = StudyInput | SessionSettlement

export type InputStep = {
  ui: StudyUi
  requests: readonly SessionEvent[]
  effects: readonly RunnerEffect[]
}

const NO_REQUESTS: readonly SessionEvent[] = []

const FLIP_EDITOR: CategoryAction = { kind: 'flip-editor' }

const AWAIT_LOADOUT: LoadoutWaitEffect = { kind: 'await-loadout' }

const HELD_BY_OFFER: ReadonlySet<SessionIntent['kind']> = new Set(['grade', 'flip', 'edit-face'])

const OFFER_CANCELLED: SessionRequest = { type: 'offer-cancelled' }

const LEFT: SessionRequest = { type: 'left' }
const EXITED: SessionRequest = { type: 'exited' }

export function inputStep(state: StudyState, event: StudyEvent, ctx: StudyContext): InputStep {
  const { session, ui } = state

  if (event.type === 'intent') return intentStep(state, event.intent, ctx)
  if (event.type === 'fling-landed') return landingStep(state)
  if (event.type === 'grade-primed') return stepped(ui, { primed: event.grade })
  if (event.type === 'flip-in-done') return flipInDoneStep(ui)
  if (event.type === 'loadout-settled') return loadoutSettledStep(ui, ctx)
  if (isPayoutInput(event)) return payoutStep(ui, event)
  if (isScoreInput(event)) return scoreStep(state, event)
  if (!isPromptAnswer(event)) return requesting(ui, [event])

  const requests = answerRequests(session, event)

  return requesting(ui, requests)
}

function payoutStep(ui: StudyUi, input: PayoutInput): InputStep {
  const payout = payoutAfter(ui.payout, ui.position, input)

  return stepped(ui, { payout })
}

function scoreStep({ session, ui }: StudyState, input: ScoreInput): InputStep {
  const score = scoreAfter(ui.score, session, input)

  return stepped(ui, { score: score.state }, score.effects)
}

function flipInDoneStep(ui: StudyUi): InputStep {
  const stage = stageOf(ui)
  const step = flipInDone(stage)

  return stepped(ui, step.state, step.effects)
}

function intentStep(state: StudyState, intent: SessionIntent, ctx: StudyContext): InputStep {
  const { session, ui } = state

  if (HELD_BY_OFFER.has(intent.kind) && isOfferOpen(session)) return stepped(ui, {})
  if (isHandIntent(intent)) return handIntentStep(state, intent)
  if (intent.kind === 'grade') return gradeIntentStep(state, intent.grade, ctx)
  if (isCategoryIntent(intent)) return categoryIntentStep(state, intent)
  if (intent.kind === 'flip') return flipIntentStep(state)
  if (intent.kind === 'start') return startIntentStep(ui, ctx.loadout, ctx.charges)
  if (intent.kind === 'edit-face') {
    const requests = editFaceStep(session, ui.position, intent)

    return requesting(ui, requests)
  }
  if (intent.kind === 'delete-cards' || intent.kind === 'move-cards') {
    return promptIntentStep(state, intent)
  }

  const idle = ui.handoff.phase === 'idle'
  const step = navStepFor(session, ui.position, idle, intent)

  return navStep(state, step)
}

function startIntentStep(
  ui: StudyUi,
  loadout: readonly SlottedKey[] | null,
  charges: HandCharges
): InputStep {
  if (ui.position.phase !== 'study' || ui.position.stage !== 'hand') return stepped(ui, {})
  if (loadout === null) return holdStartStep(ui)

  const step = startStep()
  const started = stepped(ui, { flip: step.state }, step.effects)

  return { ...started, requests: [{ type: 'started', loadout, charges }] }
}

function holdStartStep(ui: StudyUi): InputStep {
  if (ui.start_held) return stepped(ui, {})

  return stepped(ui, { start_held: true }, [AWAIT_LOADOUT])
}

function loadoutSettledStep(ui: StudyUi, { loadout, charges }: StudyContext): InputStep {
  if (!ui.start_held) return stepped(ui, {})

  const released = { ...ui, start_held: false }

  return startIntentStep(released, loadout ?? [], charges)
}

function handIntentStep(state: StudyState, intent: HandIntent): InputStep {
  if (intent.kind === 'play-hand') return playIntentStep(state, intent.key)
  if (intent.kind === 'cancel-offer') return requesting(state.ui, [OFFER_CANCELLED])

  const picked: SessionRequest = { type: 'offer-picked', card_id: intent.card_id }

  return requesting(state.ui, [picked])
}

function playIntentStep({ session, ui }: StudyState, key: HandKey): InputStep {
  const active = activeCardOf(session)
  const idle = ui.handoff.phase === 'idle' && isBareStage(ui.position, 'studying')

  if (!idle || !active || ui.flip?.card_id === active.id) return stepped(ui, {})

  return requesting(ui, [{ type: 'hand-played', key }])
}

function promptIntentStep({ session, ui }: StudyState, intent: PromptIntent): InputStep {
  if (intent.target.kind === 'active' && ui.handoff.phase !== 'idle') return stepped(ui, {})

  const prompts = promptStep(session, ui.position, intent)

  return stepped(ui, {}, prompts)
}

function categoryIntentStep({ session, ui }: StudyState, action: CategoryAction): InputStep {
  const step = categoryStepFrom(ui.position, session, action)

  return stepped(ui, { position: step.state }, step.effects)
}

function flipIntentStep({ session, ui }: StudyState): InputStep {
  if (ui.handoff.phase !== 'idle') return stepped(ui, {})

  if (categoryViewOf(ui.position)?.mode.kind === 'editing') {
    return categoryIntentStep({ session, ui }, FLIP_EDITOR)
  }

  const step = flipStep(session, ui.flip)

  return stepped(ui, { flip: step.state }, step.effects)
}

function gradeIntentStep({ session, ui }: StudyState, grade: Grade, ctx: StudyContext): InputStep {
  const outgoing = activeCardOf(session)
  const idle = ui.handoff.phase === 'idle' && isBareStage(ui.position, 'studying')

  if (!idle || !outgoing || !isGradable(session)) return stepped(ui, {})

  const side = faceSideOf(session, ui.flip)
  const handoff: Handoff = { phase: 'flinging', outgoing, side }
  const flinging = stepped(ui, { handoff, primed: null, flip: null }, [{ kind: 'fling', grade }])

  return { ...flinging, requests: gradedRequests(session, grade, ctx) }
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
  if ('leave' in step) return leavingStep(ui, LEFT)
  if ('exit' in step) return leavingStep(ui, EXITED)

  const position = positionAfter(ui.position, step)
  const start_held = ui.start_held && isStage(position, 'hand')
  const payout = payoutAt(ui.payout, position)

  return stepped(ui, { position, start_held, payout })
}

function leavingStep(ui: StudyUi, request: SessionRequest): InputStep {
  const released = stepped(ui, { start_held: false })

  return { ...released, requests: [request] }
}

function gradedRequests(session: StudySession, grade: Grade, ctx: StudyContext): SessionRequest[] {
  const card = activeCardOf(session)

  if (!card || session.status !== 'live') return []

  const scheduler = indexDecks(session.decks).schedulerFor(card.deck_id)
  const scheduled = scheduleGrade(card, scheduler, grade, ctx.at)

  return [{ type: 'graded', scheduled }]
}

function stageOf({ handoff }: StudyUi): Stage {
  return { handoff }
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
