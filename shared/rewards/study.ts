import { addFortune, type Loadout, type PowerUp, type PowerUpKey } from '@shared/powerups'
import { defineReward, occasion } from './define.ts'

const ROUNDING_SLACK = 1e-9

export type ScoredAnswer = {
  card_id: number
  passed: boolean
  weight: number
  is_new: boolean
  before_interval: number
}

export type SessionScore = {
  base: number
  fortune: number
  scored: readonly number[]
  fired: readonly PowerUpKey[]
}

export const sessionScore = defineReward({
  key: 'study.session_score',
  clips_per_pass: 0.2,
  base_fortune: 1
})

export const STUDY_REWARDS = [sessionScore] as const

export function sessionScoreOccasion(session_id: string): string {
  return occasion('session', session_id, 'score')
}

export function sessionSpendOccasion(session_id: string): string {
  return occasion('session', session_id, 'spend')
}

export function emptySessionScore(): SessionScore {
  return { base: 0, fortune: sessionScore.base_fortune, scored: [], fired: [] }
}

export function scoreAnswer(
  score: SessionScore,
  answer: ScoredAnswer,
  loadout: Loadout
): SessionScore {
  const { card_id, passed, weight } = answer

  if (!passed || score.scored.includes(card_id)) return score

  const scored: SessionScore = {
    ...score,
    base: score.base + weight * sessionScore.clips_per_pass,
    scored: [...score.scored, card_id]
  }

  return loadout.reduce((next, powerUp) => applyPowerUp(next, powerUp, answer), scored)
}

export function bankedClips({ base, fortune }: Pick<SessionScore, 'base' | 'fortune'>): number {
  const earned = base * fortune + ROUNDING_SLACK

  return Math.floor(earned)
}

function applyPowerUp(
  score: SessionScore,
  powerUp: PowerUp<PowerUpKey>,
  answer: ScoredAnswer
): SessionScore {
  if (powerUp.play !== 'slotted' || !powerUp.fires(answer)) return score

  const fired = score.fired.includes(powerUp.item.key)
    ? score.fired
    : [...score.fired, powerUp.item.key]

  return { ...score, fortune: addFortune(score.fortune, powerUp.fortune), fired }
}
