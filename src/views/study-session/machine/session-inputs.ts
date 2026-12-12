import type { Grade } from 'ts-fsrs'
import type { ReviewPlay, SwipeSignals } from '@type/study-session'
import type { HandKey, PlayAct } from '@shared/powerups'
import type { RoundLoadout } from '@shared/round'
import { positionAfter, positionOn, type NavStep, type SessionPosition } from './session-position'
import { isStage } from './study-stage'
import { navStepFor, type NavIntent } from './session-navigation'
import { holdReleased, isGradable, type Handoff, type StageStep } from './session-handoff'
import { faceSideOf, flipStep, startStep, startingSideOf } from './card-flip'
import { playFlipped, playHidden, playOf, playShown } from './card-play'
import { animationDoneStep, isAnimationDone, type AnimationDone } from './session-animation-inputs'
import { requesting, stepped, type InputStep } from './input-step'
import { NO_EFFECTS } from './step'
import { editFaceStep, type EditFaceIntent } from './card-edit'
import { answerRequests, isPromptAnswer, promptStep, type PromptIntent } from './session-prompts'
import {
  scheduleGrade,
  indexDecks,
  activeCardOf,
  hasPendingChoice,
  lifecycleOf,
  type SessionRequest,
  type StudySession
} from '@/composables/study-session'
import { isPayoutInput, payoutAfter } from './payout-beat'
import { isReturnInput, returnAfter, returnOf } from './round-return'
import { isScoreInput, scoreAfter } from './score-beat'
import type { StudyContext, StudyState, StudyUi } from './session-state'
import type {
  LoadoutWaitEffect,
  PayoutInput,
  ReturnInput,
  ScoreInput,
  SessionSettlement
} from './machine-types'

export type SessionIntent =
  | { kind: 'start' }
  | { kind: 'flip' }
  | GradeIntent
  | NavIntent
  | EditFaceIntent
  | PromptIntent
  | PowerUpIntent
  | { kind: 'cash-out' }

type CardIntent = EditFaceIntent | PromptIntent

type VisibilityInput = { type: 'app-hidden' } | { type: 'app-shown' }

type GradeIntent = { kind: 'grade'; grade: Grade; swipe?: SwipeSignals }

type PowerUpIntent = { kind: 'power-up'; act: Exclude<PlayAct, { kind: 'rolled' }> }

export type StudyInput =
  | { type: 'intent'; intent: SessionIntent }
  | AnimationDone
  | { type: 'grade-primed'; grade: Grade | null }
  | VisibilityInput
  | PayoutInput
  | ReturnInput
  | ScoreInput

export type StudyEvent = StudyInput | SessionSettlement

type Answer = { grade: Grade; play: ReviewPlay | null }

const AWAIT_LOADOUT: LoadoutWaitEffect = { kind: 'await-loadout' }

const NO_POWER_UPS: RoundLoadout = { equipped: [], charges: {} }

const HELD_BY_CHOICE: ReadonlySet<SessionIntent['kind']> = new Set(['grade', 'flip', 'edit-face'])

const CANCELS_CHOICE: ReadonlySet<SessionIntent['kind']> = new Set(['toggle-pouch', 'dismiss'])

const HELD_BY_HANDOFF: ReadonlySet<SessionIntent['kind']> = new Set([
  'flip',
  'delete-cards',
  'move-cards'
])

const CARD_INTENTS: ReadonlySet<SessionIntent['kind']> = new Set([
  'edit-face',
  'delete-cards',
  'move-cards'
] satisfies CardIntent['kind'][])

const VISIBILITY: ReadonlySet<StudyEvent['type']> = new Set([
  'app-hidden',
  'app-shown'
] satisfies VisibilityInput['type'][])

const CHOICE_DISMISSED: SessionRequest = { type: 'power-up', act: { kind: 'dismiss' } }

const LEFT: SessionRequest = { type: 'left' }

const NEXT_ROUND: SessionRequest = { type: 'next-round' }

export function inputStep(state: StudyState, event: StudyEvent, ctx: StudyContext): InputStep {
  const { session, ui } = state

  if (event.type === 'intent') return intentStep(state, event.intent, ctx)
  if (isAnimationDone(event)) return animationDoneStep(state, event, ctx)
  if (event.type === 'grade-primed') return stepped(ui, { primed: event.grade })
  if (isVisibilityInput(event)) return visibilityStep(ui, event, ctx)
  if (event.type === 'loadout-settled') return loadoutSettledStep(ui, ctx)
  if (isPayoutInput(event)) return payoutStep(ui)
  if (isReturnInput(event)) return returnStep(state, event)
  if (isScoreInput(event)) return scoreStep(state, event)
  if (!isPromptAnswer(event)) return requesting(ui, [event])

  const requests = answerRequests(session, event)

  return requesting(ui, requests)
}

function isVisibilityInput(event: StudyEvent): event is VisibilityInput {
  return VISIBILITY.has(event.type)
}

function visibilityStep(ui: StudyUi, event: VisibilityInput, { at }: StudyContext): InputStep {
  const play = event.type === 'app-hidden' ? playHidden(ui.play, at) : playShown(ui.play, at)

  return stepped(ui, { play })
}

function payoutStep(ui: StudyUi): InputStep {
  const payout = payoutAfter(ui.payout, ui.position)

  return stepped(ui, { payout })
}

function returnStep({ session, ui }: StudyState, input: ReturnInput): InputStep {
  const round_return = returnAfter(ui.round_return, input, session)

  return stepped(ui, { round_return: round_return.state }, round_return.effects)
}

function scoreStep({ session, ui }: StudyState, input: ScoreInput): InputStep {
  const stage = bankReleased(ui, session, input)
  const { handoff } = stage.state
  const score = scoreAfter(ui.score, input, { session, handoff })
  const hold = { handoff, score: score.state }
  const banked = input.type === 'score-banked'
  const position = banked ? positionOn(ui.position, { session }, hold) : ui.position
  const effects = [...stage.effects, ...score.effects]

  return stepped(ui, { handoff, score: score.state, position }, effects)
}

function bankReleased(ui: StudyUi, session: StudySession, input: ScoreInput): StageStep {
  const stage = { handoff: ui.handoff }

  if (input.type !== 'score-banked') return { state: stage, effects: NO_EFFECTS }

  return holdReleased(stage, session)
}

function intentStep(state: StudyState, intent: SessionIntent, ctx: StudyContext): InputStep {
  const { session, ui } = state

  if (isHeld(state, intent.kind)) return stepped(ui, {})
  if (cancelsChoice(state, intent.kind)) return requesting(ui, [CHOICE_DISMISSED])
  if (intent.kind === 'power-up') return powerUpIntentStep(state, intent)
  if (intent.kind === 'grade') return gradeIntentStep(state, intent, ctx)
  if (intent.kind === 'flip') return flipIntentStep(state, ctx)
  if (intent.kind === 'start') return startIntentStep(ui, ctx.powerups)
  if (intent.kind === 'cash-out') return cashOutStep(state)
  if (isCardIntent(intent)) return cardIntentStep(state, intent)

  const idle = ui.handoff.phase === 'idle' && ui.round_return === null
  const step = navStepFor(session, ui.position, idle, intent)

  return navStep(state, step)
}

function isCardIntent(intent: SessionIntent): intent is CardIntent {
  return CARD_INTENTS.has(intent.kind)
}

function cardIntentStep({ session, ui }: StudyState, intent: CardIntent): InputStep {
  if (intent.kind === 'edit-face') {
    const requests = editFaceStep(ui.position, intent)

    return requesting(ui, requests)
  }

  const prompts = promptStep(session, intent)

  return stepped(ui, {}, prompts)
}

function flipIntentStep({ session, ui }: StudyState, { at }: StudyContext): InputStep {
  const flip = flipStep(session, ui.flip)
  const flipped = flip.state

  if (!flipped || flipped === ui.flip) return stepped(ui, { flip: flipped }, flip.effects)

  const active = activeCardOf(session)
  const to_starting_side = flipped.side === startingSideOf(session, active)
  const play = playFlipped(ui.play, { card_id: flipped.card_id, to_starting_side }, at)

  return stepped(ui, { flip: flipped, play }, flip.effects)
}

function isHeld({ session, ui }: StudyState, kind: SessionIntent['kind']): boolean {
  if (HELD_BY_CHOICE.has(kind) && hasPendingChoice(session)) return true

  return HELD_BY_HANDOFF.has(kind) && ui.handoff.phase !== 'idle'
}

function cancelsChoice({ session }: StudyState, kind: SessionIntent['kind']): boolean {
  return CANCELS_CHOICE.has(kind) && hasPendingChoice(session)
}

function startIntentStep(ui: StudyUi, powerups: RoundLoadout | null): InputStep {
  if (ui.position.phase !== 'study' || ui.position.stage !== 'hand') return stepped(ui, {})
  if (powerups === null) return holdStartStep(ui)

  const step = startStep()
  const started = stepped(ui, { flip: step.state }, step.effects)

  return { ...started, requests: [{ type: 'started', powerups }] }
}

function holdStartStep(ui: StudyUi): InputStep {
  if (ui.start_held) return stepped(ui, {})

  return stepped(ui, { start_held: true }, [AWAIT_LOADOUT])
}

function loadoutSettledStep(ui: StudyUi, { powerups }: StudyContext): InputStep {
  if (!ui.start_held) return stepped(ui, {})

  const released = { ...ui, start_held: false }

  return startIntentStep(released, powerups ?? NO_POWER_UPS)
}

function powerUpIntentStep(state: StudyState, { act }: PowerUpIntent): InputStep {
  if (act.kind === 'play') return playIntentStep(state, act.key)

  return requesting(state.ui, [{ type: 'power-up', act }])
}

function playIntentStep({ session, ui }: StudyState, key: HandKey): InputStep {
  if (hasPendingChoice(session)) return requesting(ui, [CHOICE_DISMISSED])

  const active = activeCardOf(session)
  const idle = ui.handoff.phase === 'idle' && isCardActionPosition(ui.position)

  if (!idle || !active || ui.flip?.card_id === active.id) return stepped(ui, {})

  return requesting(ui, [{ type: 'power-up', act: { kind: 'play', key } }])
}

function isCardActionPosition(position: SessionPosition): boolean {
  return isStage(position, 'studying') && position.overlay?.kind !== 'edit'
}

function gradeIntentStep(
  { session, ui }: StudyState,
  { grade, swipe }: GradeIntent,
  ctx: StudyContext
): InputStep {
  const outgoing = activeCardOf(session)
  const idle = ui.handoff.phase === 'idle' && isCardActionPosition(ui.position)

  if (!idle || !outgoing || !isGradable(session)) return stepped(ui, {})

  const side = faceSideOf(session, ui.flip)
  const handoff: Handoff = { phase: 'flinging', outgoing, side }
  const flinging = stepped(ui, { handoff, primed: null, flip: null }, [{ kind: 'fling', grade }])

  const timing = playOf(ui.play, outgoing.id, ctx.at)
  const play = timing && { ...timing, swipe: swipe ?? null }
  const answer: Answer = { grade, play }

  return { ...flinging, requests: gradedRequests(session, answer, ctx) }
}

function navStep(state: StudyState, step: NavStep | null): InputStep {
  const { ui } = state

  if (!step) return stepped(ui, {})
  if ('leave' in step) return leavingStep(ui)

  const position = positionAfter(ui.position, step)
  const start_held = ui.start_held && isStage(position, 'hand')

  return stepped(ui, { position, start_held })
}

function leavingStep(ui: StudyUi): InputStep {
  const released = stepped(ui, { start_held: false })

  return { ...released, requests: [LEFT] }
}

function cashOutStep({ session, ui }: StudyState): InputStep {
  if (ui.position.phase !== 'summary' || lifecycleOf(session) !== 'summary') return stepped(ui, {})

  const round_return = returnOf(session)

  return requesting({ ...ui, round_return }, [NEXT_ROUND])
}

function gradedRequests(
  session: StudySession,
  { grade, play }: Answer,
  ctx: StudyContext
): SessionRequest[] {
  const card = activeCardOf(session)

  if (!card || session.status !== 'live') return []

  const scheduler = indexDecks(session.decks).schedulerFor(card.deck_id)
  const scheduled = scheduleGrade(card, scheduler, grade, ctx.at)

  return [{ type: 'graded', scheduled: { ...scheduled, play } }]
}
