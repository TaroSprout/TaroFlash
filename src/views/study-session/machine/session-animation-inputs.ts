import { IDLE, dealInDone, flingLanded, flipInDone, type Stage } from './session-handoff'
import { positionOn } from './session-position'
import { scoreSettled } from './score-beat'
import { playArmed } from './card-play'
import { stepped, type InputStep } from './input-step'
import type { StudyContext, StudyState, StudyUi } from './session-state'

export type AnimationDone =
  | { type: 'fling-landed' }
  | { type: 'deal-in-done' }
  | { type: 'flip-in-done' }

const ANIMATION_DONE: ReadonlySet<string> = new Set([
  'fling-landed',
  'deal-in-done',
  'flip-in-done'
] satisfies AnimationDone['type'][])

export function isAnimationDone(event: { type: string }): event is AnimationDone {
  return ANIMATION_DONE.has(event.type)
}

export function animationDoneStep(
  state: StudyState,
  event: AnimationDone,
  ctx: StudyContext
): InputStep {
  if (event.type === 'fling-landed') return landingStep(state)
  if (event.type === 'deal-in-done') return dealInDoneStep(state)

  return flipInDoneStep(state, ctx)
}

function landingStep({ session, ui }: StudyState): InputStep {
  const stage = stageOf(ui)
  const held = ui.score.bank === 'firing'
  const landed = flingLanded(stage, session, { held })
  const position = positionOn(ui.position, { session }, { handoff: IDLE, score: ui.score })

  return stepped(ui, { ...landed.state, position }, landed.effects)
}

function dealInDoneStep({ session, ui }: StudyState): InputStep {
  const stage = stageOf(ui)
  const step = dealInDone(stage, session)

  return stepped(ui, step.state, step.effects)
}

function flipInDoneStep({ session, ui }: StudyState, ctx: StudyContext): InputStep {
  const { handoff } = ui

  if (handoff.phase !== 'flipping-in') return stepped(ui, {})

  const flipped = flipInDone({ handoff })
  const score = scoreSettled(ui.score, session)
  const play = playArmed(ui.play, handoff.incoming_id, ctx.at)
  const effects = [...flipped.effects, ...score.effects]

  return stepped(ui, { ...flipped.state, score: score.state, play }, effects)
}

function stageOf({ handoff }: StudyUi): Stage {
  return { handoff }
}
