import {
  applyChange,
  type AnswerFacts,
  type Loadout,
  type SlottedKey,
  type SlottedPowerUp
} from '@shared/powerups'
import { defineReward, occasion } from './define.ts'

const ROUNDING_SLACK = 1e-9

export type ScoredAnswer = AnswerFacts & {
  card_id: number
  weight: number
}

export type Firing = {
  card_id: number
  key: SlottedKey
}

export type SessionScore = {
  base: number
  fortune: number
  scored: readonly number[]
  firings: readonly Firing[]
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

export function sessionPlayOccasion(
  session_id: string,
  play_index: number,
  charge_index: number
): string {
  return occasion('session', session_id, 'play', play_index, charge_index)
}

export function emptySessionScore(): SessionScore {
  return { base: 0, fortune: sessionScore.base_fortune, scored: [], firings: [] }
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

export function bankedClips({ base, fortune }: Pick<SessionScore, 'base' | 'fortune'>): number {
  const earned = base * fortune + ROUNDING_SLACK

  return Math.floor(earned)
}

function scorePass(score: SessionScore, { card_id, weight }: ScoredAnswer): SessionScore {
  return {
    ...score,
    base: score.base + weight * sessionScore.clips_per_pass,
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
