import {
  addFortune,
  answer,
  isHandKey,
  pendingOf,
  play,
  type PayoutFiring,
  type PendingChoice,
  type PlayAct,
  type PlayContext,
  type PlayOutcome,
  type Spend
} from '@shared/powerups'
import { sessionScore } from '@shared/rewards'
import type { SessionFact } from './session-facts'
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
import { passPoints } from './session-round'

export type Scoring = Pick<SessionRecord, 'score' | 'powerups'>

type PlayedAnswer = Scoring & { payout: Payout }

const NO_PAYOUT: Payout = { points: 0, firings: [] }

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
  const passed = scored.passed ? scorePass(score, scored.card_id, points) : score

  if (!powerups) return { score: passed, powerups, payout: { points, firings: [] } }

  const outcome = answer(powerups, scored)
  const fortune = outcome.firings.reduce(foldFiring, passed.fortune)
  const payout: Payout = { points, firings: outcome.firings }

  return { score: { ...passed, fortune }, powerups: outcome.state, payout }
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
  const facts = [...outcome.spends.flatMap(spendFacts), ...servedFacts(outcome)]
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

function scorePass(score: SessionScore, card_id: number, earned: number): SessionScore {
  return {
    ...score,
    points: score.points + earned,
    scored: [...score.scored, card_id]
  }
}

function spendFacts({ key, at }: Spend): SessionFact[] {
  if (at.kind !== 'play' || !isHandKey(key)) return []

  return [{ kind: 'spend-play', key, play: at.play }]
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
