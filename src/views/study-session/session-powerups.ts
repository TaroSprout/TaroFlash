import { applyChange, type Loadout, type SlottedKey, type SlottedPowerUp } from '@shared/powerups'
import { POINTS_PER_PASS, sessionScore } from '@shared/rewards'
import type { Firing, ScoredAnswer, SessionScore } from './session-record-types'

export function emptySessionScore(): SessionScore {
  return { points: 0, fortune: sessionScore.base_fortune, scored: [], firings: [] }
}

export function scoreAnswer(
  score: SessionScore,
  answer: ScoredAnswer,
  loadout: Loadout
): SessionScore {
  if (score.scored.includes(answer.card_id)) return score

  const scored = answer.passed ? scorePass(score, answer) : score

  return loadout.reduce((next, powerUp) => applyPowerUp(next, powerUp, answer), scored)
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
  answer: ScoredAnswer
): SessionScore {
  const firing: Firing = { card_id: answer.card_id, key: powerUp.item.key }

  if (!powerUp.fires(answer) || hasFired(score, firing)) return score

  const fortune = powerUp.changes.reduce(applyChange, score.fortune)

  return { ...score, fortune, firings: [...score.firings, firing] }
}

function hasFired({ firings }: SessionScore, { card_id, key }: Firing): boolean {
  return firings.some((firing) => firing.card_id === card_id && firing.key === key)
}
