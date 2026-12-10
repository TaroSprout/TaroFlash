import {
  addFortune,
  answer,
  pendingOf,
  play,
  type PayoutFiring,
  type PendingChoice,
  type PlayAct,
  type PlayContext,
  type PlayOutcome
} from '@shared/powerups'
import { passPoints, sessionScore } from '@shared/rewards'
import { spendFact, type SessionFact } from './session-facts'
import type {
  ArrivalPreview,
  ArrivingCard,
  Payout,
  ScoredAnswer,
  SessionEffect,
  SessionRecord,
  SessionScore,
  Transition
} from './session-record-types'
import type { StudySession } from './session-types'
import { activeId, laterIds, recordOf } from './session-progress'

export type Scoring = Pick<SessionRecord, 'score' | 'powerups'>

export type PlayedAnswer = Scoring & { payout: Payout }

export const NO_PAYOUT: Payout = { points: 0, firings: [] }

export function emptySessionScore(): SessionScore {
  return { points: 0, fortune: sessionScore.base_fortune, scored: [] }
}

export function scoreAnswer(scoring: Scoring, scored: ScoredAnswer): Scoring {
  const { score, powerups } = playAnswer(scoring, scored)

  return { score, powerups }
}

export function playAnswer(scoring: Scoring, scored: ScoredAnswer): PlayedAnswer {
  const { score, powerups } = scoring

  if (score.scored.includes(scored.card_id)) return { score, powerups, payout: NO_PAYOUT }

  const points = scored.passed ? passPoints(scored) : 0

  const outcome = powerups ? answer(powerups, scored) : null
  const payout: Payout = { points, firings: outcome?.firings ?? [] }
  const next = scoreCard(score, scored.card_id, payout)

  return { score: next, powerups: outcome?.state ?? powerups, payout }
}

export function arrivalPreview(scoring: Scoring, arriving: ArrivingCard): ArrivalPreview {
  const scored: ScoredAnswer = { ...arriving, passed: true }
  const { payout } = playAnswer(scoring, scored)

  return { card_id: arriving.card_id, ...payout }
}

export function arrivalPreviewOf(record: SessionRecord): ArrivalPreview | null {
  const card_id = activeId(record)

  if (record.phase !== 'studying' || card_id === null) return null

  const dealt = record.dealt[card_id]

  if (!dealt) return null

  return arrivalPreview(record, { ...dealt, card_id })
}

export function playContextOf(record: SessionRecord): PlayContext {
  return { card_id: activeId(record), pool: laterIds(record) }
}

export function pendingChoiceOf(record: SessionRecord): PendingChoice | null {
  if (!record.powerups) return null

  const ctx = playContextOf(record)

  return pendingOf(record.powerups, ctx)
}

export function hasPendingChoice(session: StudySession): boolean {
  const record = recordOf(session)

  return record !== null && pendingChoiceOf(record) !== null
}

export function playPowerUp(record: SessionRecord, act: PlayAct): Transition {
  if (!record.powerups || !isPlayableIn(record, act)) return { record, effects: [], facts: [] }

  const ctx = playContextOf(record)
  const outcome = play(record.powerups, act, ctx)
  const facts = [...outcome.spends.map(spendFact), ...servedFacts(outcome)]
  const effects = rollEffects(outcome)

  if (outcome.state === record.powerups && !outcome.swap) return { record, effects, facts }

  const queue = outcome.swap ? swapped(record.queue, outcome.swap) : record.queue

  return { record: { ...record, queue, powerups: outcome.state }, effects, facts }
}

function isPlayableIn(record: SessionRecord, act: PlayAct): boolean {
  return act.kind === 'dismiss' || record.phase === 'studying'
}

function foldFiring(fortune: number, firing: PayoutFiring): number {
  return addFortune(fortune, firing.fortune)
}

function scoreCard(score: SessionScore, card_id: number, payout: Payout): SessionScore {
  const raised = payout.firings.reduce((sum, firing) => sum + firing.points, 0)

  return {
    points: score.points + payout.points + raised,
    fortune: payout.firings.reduce(foldFiring, score.fortune),
    scored: [...score.scored, card_id]
  }
}

function servedFacts({ served }: PlayOutcome): SessionFact[] {
  return served === undefined ? [] : [{ kind: 'card-served', card_id: served }]
}

function rollEffects({ roll }: PlayOutcome): SessionEffect[] {
  return roll ? [{ kind: 'roll-power-up', ...roll }] : []
}

function swapped(queue: readonly number[], { from, to }: { from: number; to: number }): number[] {
  return queue.map((id) => {
    if (id === from) return to
    if (id === to) return from

    return id
  })
}
