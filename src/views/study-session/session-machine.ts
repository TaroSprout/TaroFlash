import { positionOn } from './session-position'
import { landedOn, stageOn, type StageStep } from './session-handoff'
import { flipOn } from './card-flip'
import { previewOn } from './rating-preview'
import { isAwardFact } from './session-facts'
import { isAwardEffect } from './session-rewards'
import { reduceAll } from './study-session'
import { inputStep, type StudyEvent } from './session-inputs'
import type { SliceInput, SfxEffect, Step } from './presenter-effects'
import type { RunnerEffect } from './session-runner'
import type { StudyContext, StudyState, StudyUi } from './session-state'
import type { SessionTransition } from './session-types'

export type StudyStep = Step<StudyState, RunnerEffect>

export function step(state: StudyState, event: StudyEvent, ctx: StudyContext): StudyStep {
  const input = inputStep(state, event, ctx.at)

  if (input.requests.length === 0) return { state: withUi(state, input.ui), effects: input.effects }

  const reduced = reduceAll(state.session, input.requests)
  const transition = gateRewards(reduced, ctx.rewarding)
  const { state: session, facts } = transition
  const effects = [...input.effects, ...transition.effects]

  if (session === state.session && facts.length === 0) {
    return { state: withUi(state, input.ui), effects }
  }

  const landing = event.type === 'fling-landed'
  const settled = settleUi(input.ui, { session, facts, at: ctx.at }, landing)

  return { state: { session, ui: settled.state }, effects: [...effects, ...settled.effects] }
}

function gateRewards(transition: SessionTransition, rewarding: boolean): SessionTransition {
  if (rewarding) return transition

  const facts = transition.facts.filter((fact) => !isAwardFact(fact))
  const effects = transition.effects.filter((effect) => !isAwardEffect(effect))

  return { ...transition, facts, effects }
}

function settleUi(ui: StudyUi, input: SliceInput, landing: boolean): Step<StudyUi, SfxEffect> {
  const position = positionOn(ui.position, input)
  const stage = stageAfter(ui, input, landing)
  const flip = flipOn(ui.flip, input)
  const preview_at = previewOn(ui.preview_at, input)

  return { state: { ...ui, position, ...stage.state, flip, preview_at }, effects: stage.effects }
}

function stageAfter(ui: StudyUi, input: SliceInput, landing: boolean): StageStep {
  const { handoff, announcements } = ui
  const staged = stageOn({ handoff, announcements }, input)

  if (!landing) return staged

  return landedOn(staged.state, input)
}

function withUi(state: StudyState, ui: StudyUi): StudyState {
  return ui === state.ui ? state : { ...state, ui }
}
