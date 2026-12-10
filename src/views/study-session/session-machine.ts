import { positionOn } from './session-position'
import { stageOn } from './session-handoff'
import { flipOn } from './card-flip'
import { payoutOn } from './payout-beat'
import { scoreOn } from './score-beat'
import { isAwardFact, type SessionFact } from './session-facts'
import { recordOf } from './session-progress'
import { reduceAll } from './study-session'
import { inputStep, type StudyEvent } from './session-inputs'
import type { ScoreEffect, SliceInput, SfxEffect, Step } from './session-effects'
import type { RunnerEffect } from './session-runner'
import type { StudyContext, StudyState, StudyUi } from './session-state'
import type { AwardEffect, SessionTransition, StudySession } from './session-types'

export type StudyStep = Step<StudyState, RunnerEffect>

export function step(state: StudyState, event: StudyEvent, ctx: StudyContext): StudyStep {
  const input = inputStep(state, event, ctx)

  if (input.requests.length === 0) return { state: withUi(state, input.ui), effects: input.effects }

  const reduced = reduceAll(state.session, input.requests)
  const { facts, awards } = gateRewards(state.session, reduced)
  const session = reduced.state
  const effects = [...input.effects, ...awards, ...reduced.effects]

  if (session === state.session && facts.length === 0) {
    return { state: withUi(state, input.ui), effects }
  }

  const settled = settleUi(input.ui, { session, facts, at: ctx.at })

  return { state: { session, ui: settled.state }, effects: [...effects, ...settled.effects] }
}

type GatedRewards = { facts: SessionFact[]; awards: AwardEffect[] }

function gateRewards(before: StudySession, reduced: SessionTransition): GatedRewards {
  const { facts } = reduced
  const record = recordOf(reduced.state) ?? recordOf(before)
  const session_id = record?.session_id

  if (session_id === undefined) return { facts, awards: [] }

  const awards = facts.filter(isAwardFact).map((fact): AwardEffect => ({ ...fact, session_id }))

  return { facts, awards }
}

function settleUi(ui: StudyUi, input: SliceInput): Step<StudyUi, SfxEffect | ScoreEffect> {
  const { handoff } = ui
  const position = positionOn(ui.position, input, handoff)
  const stage = stageOn({ handoff }, input)
  const flip = flipOn(ui.flip, input)
  const payout = payoutOn(ui.payout, input)
  const score = scoreOn(ui.score, input, stage.state.handoff)

  return {
    state: { ...ui, position, ...stage.state, flip, payout, score: score.state },
    effects: [...stage.effects, ...score.effects]
  }
}

function withUi(state: StudyState, ui: StudyUi): StudyState {
  return ui === state.ui ? state : { ...state, ui }
}
