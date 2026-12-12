import { positionOn } from './session-position'
import { stageOn } from './session-handoff'
import { flipOn } from './card-flip'
import { playOn } from './card-play'
import { payoutOn } from './payout-beat'
import { returnOn } from './round-return'
import { scoreOn } from './score-beat'
import { cameFromOn } from './session-screen'
import {
  isAwardFact,
  type SessionFact,
  recordOf,
  reduceAll,
  type SessionTransition,
  type StudySession
} from '@/composables/study-session'
import { inputStep } from './session-inputs'
import type { PathEffect, ScoreEffect, SfxEffect } from './screen-effects'
import type { SliceInput, Step } from './step'
import type { AwardEffect, RunnerEffect } from './machine-types'
import type { StudyContext, StudyState, StudyUi } from './session-state'
import type { StudyEvent } from './study-events'

export type StudyStep = Step<StudyState, RunnerEffect>

export function step(state: StudyState, event: StudyEvent, ctx: StudyContext): StudyStep {
  const input = inputStep(state, event, ctx)

  if (input.requests.length === 0)
    return { state: withUi(state, state.session, input.ui), effects: input.effects }

  const reduced = reduceAll(state.session, input.requests)
  const { facts, awards } = gateRewards(state.session, reduced)
  const session = reduced.state
  const effects = [...input.effects, ...awards, ...reduced.effects]

  if (session === state.session && facts.length === 0) {
    return { state: withUi(state, state.session, input.ui), effects }
  }

  const settled = settleUi(input.ui, { session, facts, at: ctx.at })

  return { state: withUi(state, session, settled.state), effects: [...effects, ...settled.effects] }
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

function settleUi(
  ui: StudyUi,
  input: SliceInput
): Step<StudyUi, SfxEffect | ScoreEffect | PathEffect> {
  const { handoff } = ui
  const stage = stageOn({ handoff }, input)
  const flip = flipOn(ui.flip, input)
  const play = playOn(ui.play, input, stage.state.handoff)
  const payout = payoutOn(ui.payout, input)
  const score = scoreOn(ui.score, input, stage.state.handoff)
  const position = positionOn(ui.position, input, { handoff, score: score.state })
  const round_return = returnOn(ui.round_return, input, position)

  return {
    state: {
      ...ui,
      position,
      ...stage.state,
      flip,
      play,
      payout,
      round_return: round_return.state,
      score: score.state
    },
    effects: [...stage.effects, ...score.effects, ...round_return.effects]
  }
}

function withUi(state: StudyState, session: StudySession, ui: StudyUi): StudyState {
  const stamped = withCameFrom(state.ui, ui)

  if (session === state.session && stamped === state.ui) return state

  return { session, ui: stamped }
}

function withCameFrom(before: StudyUi, ui: StudyUi): StudyUi {
  const came_from = cameFromOn(ui.came_from, before.position, ui.position)

  return came_from === ui.came_from ? ui : { ...ui, came_from }
}
