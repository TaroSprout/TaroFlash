import type { Grade } from 'ts-fsrs'
import type { ReviewPlay } from '@type/study-session'
import type { HandKey } from '@shared/powerups'
import type { RoundLoadout } from '@shared/round'
import { positionAfter, type NavStep, type SessionPosition } from './session-position'
import { isStage } from './study-stage'
import { navStepFor, type NavReadiness } from './session-navigation'
import { isCardAway, isGradable, type Handoff } from './session-handoff'
import { faceSideOf, flipStep, startStep, startingSideOf } from './card-flip'
import { playFlipped, playOf } from './card-play'
import { requesting, stepped, type InputStep } from './input-step'
import { editFaceStep } from './card-edit'
import { answerRequests, isPromptAnswer, promptStep } from './session-prompts'
import {
  scheduleGrade,
  indexDecks,
  activeCardOf,
  hasPendingChoice,
  lifecycleOf,
  type SessionRequest,
  type StudySession
} from '@/composables/study-session'
import { returnOf } from './round-return'
import type { StudyContext, StudyState, StudyUi } from './session-state'
import type { LoadoutWaitEffect } from './machine-types'
import type {
  CompletionInput,
  EditFaceIntent,
  GradeIntent,
  PowerUpIntent,
  PromptIntent,
  SessionIntent,
  StudyEvent
} from './study-events'

type CardIntent = EditFaceIntent | PromptIntent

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

const COMPLETIONS: Record<CompletionInput['type'], true> = {
  'fling-landed': true,
  'deal-in-done': true,
  'flip-in-done': true,
  'card-returned': true,
  'app-hidden': true,
  'app-shown': true,
  'payout-dealt': true,
  'round-path-entered': true,
  'round-stamped': true,
  'round-shaken': true,
  'round-glided': true,
  'round-revealed': true,
  'score-swept': true,
  'score-banked': true
}

const CHOICE_DISMISSED: SessionRequest = { type: 'power-up', act: { kind: 'dismiss' } }

const LEFT: SessionRequest = { type: 'left' }

const NEXT_ROUND: SessionRequest = { type: 'next-round' }

export function inputStep(state: StudyState, event: StudyEvent, ctx: StudyContext): InputStep {
  const { session, ui } = state

  if (event.type === 'intent') return intentStep(state, event.intent, ctx)
  if (isCompletion(event)) return stepped(ui, {})
  if (event.type === 'grade-primed') return stepped(ui, { primed: event.grade })
  if (event.type === 'loadout-settled') return loadoutSettledStep(ui, ctx)
  if (!isPromptAnswer(event)) return requesting(ui, [event])

  const requests = answerRequests(session, event)

  return requesting(ui, requests)
}

function isCompletion(event: StudyEvent): event is CompletionInput {
  return event.type in COMPLETIONS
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

  const ready = navReadinessOf(ui)
  const step = navStepFor(session, ui.position, ready, intent)

  return navStep(state, step)
}

function navReadinessOf({ handoff, round_return }: StudyUi): NavReadiness {
  if (round_return !== null) return { card: false, pouch: false }

  const card = handoff.phase === 'idle'

  return { card, pouch: card || isCardAway(handoff) }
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

  const { phase } = ui.handoff

  return HELD_BY_HANDOFF.has(kind) && phase !== 'idle' && phase !== 'stowed'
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
