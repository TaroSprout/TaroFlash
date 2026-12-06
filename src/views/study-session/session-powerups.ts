import {
  applyChange,
  HAND_POWER_UP_BY_KEY,
  spendFortune,
  type AnswerPlay,
  type HistoryEntry,
  type Loadout,
  type SlottedKey,
  type SlottedPowerUp
} from '@shared/powerups'
import { POINTS_PER_PASS, sessionScore } from '@shared/rewards'
import type { Firing, ScoredAnswer, SessionScore } from './session-record-types'

type HandPlayEntry = Extract<HistoryEntry, { kind: 'hand-play' }>

export function emptySessionScore(): SessionScore {
  return { points: 0, fortune: sessionScore.base_fortune, scored: [], firings: [], history: [] }
}

export function scoreAnswer(
  score: SessionScore,
  answer: ScoredAnswer,
  loadout: Loadout
): SessionScore {
  if (score.scored.includes(answer.card_id)) return score

  const play: AnswerPlay = { answer, history: score.history }
  const scored = answer.passed ? scorePass(score, answer) : score
  const raised = loadout.reduce(
    (next, powerUp) => applyPowerUp(next, powerUp, play, answer),
    scored
  )
  const entry: HistoryEntry = { kind: 'answer', answer }

  return { ...raised, history: [...raised.history, entry] }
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

function scorePass(
  score: SessionScore,
  { card_id, weight, difficulty_factor }: ScoredAnswer
): SessionScore {
  const earned = weight * difficulty_factor * POINTS_PER_PASS

  return {
    ...score,
    points: score.points + earned,
    scored: [...score.scored, card_id]
  }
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
