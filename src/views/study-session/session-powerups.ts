import {
  applyChange,
  HAND_POWER_UP_BY_KEY,
  loadoutOf,
  spendFortune,
  type AnswerPlay,
  type HistoryEntry,
  type Loadout,
  type SlottedKey,
  type SlottedPowerUp
} from '@shared/powerups'
import { sessionScore } from '@shared/rewards'
import type {
  ArrivalPreview,
  ArrivingCard,
  Firing,
  Payout,
  PayoutFiring,
  ScoredAnswer,
  SessionRecord,
  SessionScore
} from './session-record-types'
import { activeId } from './session-progress'
import { passPoints } from './session-round'

type HandPlayEntry = Extract<HistoryEntry, { kind: 'hand-play' }>

type PlayedAnswer = { score: SessionScore; payout: Payout }

const TENTHS = 10

export function emptySessionScore(): SessionScore {
  return { points: 0, fortune: sessionScore.base_fortune, scored: [], firings: [], history: [] }
}

export function scoreAnswer(
  score: SessionScore,
  answer: ScoredAnswer,
  loadout: Loadout
): SessionScore {
  return playAnswer(score, answer, loadout).score
}

export function playAnswer(
  score: SessionScore,
  answer: ScoredAnswer,
  loadout: Loadout
): PlayedAnswer {
  if (score.scored.includes(answer.card_id)) return { score, payout: { points: 0, firings: [] } }

  const play: AnswerPlay = { answer, history: score.history }
  const points = answer.passed ? passPoints(answer) : 0
  const scored = answer.passed ? scorePass(score, answer.card_id, points) : score
  const passed: PlayedAnswer = { score: scored, payout: { points, firings: [] } }
  const raised = loadout.reduce((next, powerUp) => {
    const score = applyPowerUp(next.score, powerUp, play, answer)

    return withFiring(next, score, powerUp.item.key)
  }, passed)
  const entry: HistoryEntry = { kind: 'answer', answer }
  const history = [...raised.score.history, entry]

  return { score: { ...raised.score, history }, payout: raised.payout }
}

export function arrivalPreview(
  score: SessionScore,
  arriving: ArrivingCard,
  loadout: Loadout
): ArrivalPreview {
  const answer: ScoredAnswer = { ...arriving, passed: true }
  const { payout } = playAnswer(score, answer, loadout)

  return { card_id: arriving.card_id, ...payout }
}

export function arrivalPreviewOf(record: SessionRecord): ArrivalPreview | null {
  const card_id = activeId(record)

  if (record.phase !== 'studying' || card_id === null) return null

  const dealt = record.dealt[card_id]

  if (!dealt) return null

  const loadout = loadoutOf(record.loadout)

  return arrivalPreview(record.score, { ...dealt, card_id }, loadout)
}

export function scoreHandPlay(score: SessionScore, entry: HandPlayEntry): SessionScore | null {
  const { cost } = HAND_POWER_UP_BY_KEY[entry.key]
  const fortune = spendFortune(score.fortune, cost.fortune)

  if (fortune === null) return null

  return { ...score, fortune, history: [...score.history, entry] }
}

export function firedKeys({ firings }: Pick<SessionScore, 'firings'>): SlottedKey[] {
  const keys = firings.map(({ key }) => key)

  return [...new Set(keys)]
}

function scorePass(score: SessionScore, card_id: number, earned: number): SessionScore {
  return {
    ...score,
    points: score.points + earned,
    scored: [...score.scored, card_id]
  }
}

function withFiring(played: PlayedAnswer, score: SessionScore, key: SlottedKey): PlayedAnswer {
  if (score === played.score) return played

  const fortune = toTenths(score.fortune - played.score.fortune)
  const firing: PayoutFiring = { key, fortune }
  const firings = [...played.payout.firings, firing]

  return { score, payout: { ...played.payout, firings } }
}

function toTenths(value: number): number {
  return Math.round(value * TENTHS) / TENTHS
}

function applyPowerUp(
  score: SessionScore,
  powerUp: SlottedPowerUp<SlottedKey>,
  play: AnswerPlay,
  { card_id }: ScoredAnswer
): SessionScore {
  const firing: Firing = { card_id, key: powerUp.item.key }

  if (!powerUp.fires(play) || hasFired(score, firing)) return score

  const fortune = powerUp.changes.reduce(
    (next, change) => applyChange(next, change, play),
    score.fortune
  )

  return { ...score, fortune, firings: [...score.firings, firing] }
}

function hasFired({ firings }: SessionScore, { card_id, key }: Firing): boolean {
  return firings.some((firing) => firing.card_id === card_id && firing.key === key)
}
