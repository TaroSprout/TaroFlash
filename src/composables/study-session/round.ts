import {
  answer,
  finish,
  play,
  startPowerUps,
  type PlayAct,
  type PlayContext,
  type PlayOutcome,
  type ScoredAnswerFacts,
  type ScoredAnswerPlay,
  type Spend
} from '@shared/powerups'
import type { StudyBonus } from '@shared/rewards'
import { roundBonuses } from './round-bonuses'
import { isRoundCleared } from './round-clear'
import { cardPoints, scoreCard, startScore } from './round-score'
import { isBossStage, roundResult, roundTarget } from './round-target'
import type { RoundResult } from '@type/study-session'
import type {
  ArrivalPreview,
  DealtCard,
  DealtRun,
  Payout,
  RoundAnswer,
  RoundEnding,
  RoundLoadout,
  RoundScore,
  RoundState
} from './round-types'

export type AnsweredRound = { round: RoundState; payout: Payout }

export type PlayedRound = Omit<PlayOutcome, 'state'> & { round: RoundState }

export type FinishedRound = {
  spends: readonly Spend[]
  bonuses: readonly StudyBonus[]
  result: RoundResult
}

export const NO_PAYOUT: Payout = { points: 0, firings: [] }

export function dealRound(
  dealt: Readonly<Record<number, DealtCard>>,
  { stage, tier, moons }: DealtRun
): RoundState {
  const forecasts = Object.values(dealt)
  const target = roundTarget(forecasts, stage)
  const boss = isBossStage(stage)

  return {
    score: startScore(),
    answers: [],
    powerups: null,
    dealt,
    target,
    tier,
    boss,
    moons: [...moons],
    crossed_on: null,
    ending: null
  }
}

export function backfillRound(
  round: RoundState,
  dealt: Readonly<Record<number, DealtCard>>
): RoundState {
  return { ...round, dealt: { ...dealt, ...round.dealt } }
}

export function equipRound(round: RoundState, { equipped, charges }: RoundLoadout): RoundState {
  if (round.powerups) return round

  return { ...round, powerups: startPowerUps([...equipped], { ...charges }) }
}

export function answerRound(round: RoundState, { card_id, passed }: RoundAnswer): AnsweredRound {
  const dealt = round.dealt[card_id]

  if (!dealt || isAnswered(round, card_id)) return { round, payout: NO_PAYOUT }

  const scored: ScoredAnswerFacts = { ...dealt, card_id, passed }
  const card_points = cardPoints(dealt, round.moons)
  const history = historyOf(round)
  const scored_play: ScoredAnswerPlay = { answer: scored, history, points: card_points }
  const outcome = round.powerups ? answer(round.powerups, scored_play) : null
  const payout: Payout = { points: passed ? card_points : 0, firings: outcome?.firings ?? [] }
  const score = scoreCard(round.score, payout)
  const answered: RoundState = {
    ...round,
    score,
    powerups: outcome?.state ?? round.powerups,
    answers: [...round.answers, { card_id, passed }],
    crossed_on: crossedOn(round, score, card_id)
  }

  return { round: answered, payout }
}

export function endRound(round: RoundState, ending: RoundEnding): RoundState {
  return { ...round, ending }
}

export function previewRound(round: RoundState, card_id: number): ArrivalPreview | null {
  if (!round.dealt[card_id]) return null

  const { payout } = answerRound(round, { card_id, passed: true })

  return { card_id, ...payout }
}

export function playRound(round: RoundState, act: PlayAct, ctx: PlayContext): PlayedRound {
  if (!round.powerups) return { round, spends: [] }

  const { state, ...outcome } = play(round.powerups, act, ctx)
  const played = state === round.powerups ? round : { ...round, powerups: state }

  return { ...outcome, round: played }
}

export function finishRound(round: RoundState, ending: RoundEnding): FinishedRound {
  const { target, score } = round
  const spends = round.powerups ? finish(round.powerups) : []
  const reached = roundResult({ target, ...score })
  const result = { ...reached, cleared: isRoundCleared(round, ending) }
  const bonuses = roundBonuses(round, ending)

  return { spends, bonuses, result }
}

export function historyOf(round: RoundState): ScoredAnswerFacts[] {
  return round.answers.flatMap((answered) => {
    const dealt = round.dealt[answered.card_id]

    return dealt ? [{ ...dealt, ...answered }] : []
  })
}

function crossedOn(round: RoundState, score: RoundScore, card_id: number): number | null {
  if (round.crossed_on !== null) return round.crossed_on

  const { target } = round
  const before = roundResult({ target, ...round.score })
  const after = roundResult({ target, ...score })

  return !before.cleared && after.cleared ? card_id : null
}

function isAnswered(round: RoundState, card_id: number): boolean {
  return round.answers.some((answered) => answered.card_id === card_id)
}
