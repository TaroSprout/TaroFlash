import { defineReward, occasion } from './define.ts'

const ROUNDING_SLACK = 1e-9

export type ScoredAnswer = {
  card_id: number
  passed: boolean
  weight: number
}

export type SessionScore = {
  base: number
  fortune: number
  scored: readonly number[]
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

export function emptySessionScore(): SessionScore {
  return { base: 0, fortune: sessionScore.base_fortune, scored: [] }
}

export function scoreAnswer(
  score: SessionScore,
  { card_id, passed, weight }: ScoredAnswer
): SessionScore {
  if (!passed || score.scored.includes(card_id)) return score

  return {
    base: score.base + weight * sessionScore.clips_per_pass,
    fortune: score.fortune,
    scored: [...score.scored, card_id]
  }
}

export function bankedClips({ base, fortune }: Pick<SessionScore, 'base' | 'fortune'>): number {
  const earned = base * fortune + ROUNDING_SLACK

  return Math.floor(earned)
}
