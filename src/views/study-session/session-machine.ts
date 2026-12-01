import { positionOn } from './session-position'
import { stageOn } from './session-handoff'
import { flipOn } from './card-flip'
import { previewOn } from './rating-preview'
import { isAwardFact, type SessionFact } from './session-facts'
import { recordOf } from './session-progress'
import { reduceAll } from './study-session'
import { inputStep, type StudyEvent } from './session-inputs'
import type { SliceInput, SfxEffect, Step } from './session-effects'
import type { RunnerEffect } from './session-runner'
import type { StudyContext, StudyState, StudyUi } from './session-state'
import type { AwardEffect, SessionTransition } from './session-types'

export type StudyStep = Step<StudyState, RunnerEffect>

export function step(state: StudyState, event: StudyEvent, ctx: StudyContext): StudyStep {
  const input = inputStep(state, event, ctx.at)

  if (input.requests.length === 0) return { state: withUi(state, input.ui), effects: input.effects }

  const reduced = reduceAll(state.session, input.requests)
  const { facts, awards } = gateRewards(reduced, ctx.rewarding)
  const session = reduced.state
  const effects = [...input.effects, ...awards, ...reduced.effects]

  if (session === state.session && facts.length === 0) {
    return { state: withUi(state, input.ui), effects }
  }

  const settled = settleUi(input.ui, { session, facts, at: ctx.at })

  return { state: { session, ui: settled.state }, effects: [...effects, ...settled.effects] }
}

type GatedRewards = { facts: SessionFact[]; awards: AwardEffect[] }

function gateRewards(reduced: SessionTransition, rewarding: boolean): GatedRewards {
  if (!rewarding) return { facts: reduced.facts.filter((fact) => !isAwardFact(fact)), awards: [] }

  const { facts } = reduced
  const session_id = recordOf(reduced.state)?.session_id

  if (session_id === undefined) return { facts, awards: [] }

  const awards = facts.filter(isAwardFact).map((fact): AwardEffect => ({ ...fact, session_id }))

  return { facts, awards }
}

function settleUi(ui: StudyUi, input: SliceInput): Step<StudyUi, SfxEffect> {
  const { handoff, announcements } = ui
  const position = positionOn(ui.position, input, handoff)
  const stage = stageOn({ handoff, announcements }, input)
  const flip = flipOn(ui.flip, input)
  const preview_at = previewOn(ui.preview_at, input)

  return { state: { ...ui, position, ...stage.state, flip, preview_at }, effects: stage.effects }
}

function withUi(state: StudyState, ui: StudyUi): StudyState {
  return ui === state.ui ? state : { ...state, ui }
}
