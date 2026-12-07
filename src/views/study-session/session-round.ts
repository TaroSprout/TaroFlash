import { POINTS_PER_PASS } from '@shared/rewards'
import type { RoundResult } from '@type/study-session'

export const MIN_RETENTION_FACTOR = 0.5

export type Forecast = { weight: number; difficulty_factor: number }

export type RoundAnswer = { passed: boolean; weight: number }

type RoundInput = {
  target: number
  points: number
  fortune: number
  answers: readonly RoundAnswer[]
}

export function passPoints({ weight, difficulty_factor }: Forecast): number {
  return weight * difficulty_factor * POINTS_PER_PASS
}

export function roundTarget(dealt: readonly Forecast[]): number {
  return dealt.reduce((sum, card) => sum + recallOf(card) * passPoints(card), 0)
}

export function retentionFactor(answers: readonly RoundAnswer[]): number {
  const passes = answers.filter((answer) => answer.passed).length
  const expected = answers.reduce((sum, answer) => sum + recallOf(answer), 0)

  if (expected === 0) return MIN_RETENTION_FACTOR

  return Math.max(MIN_RETENTION_FACTOR, passes / expected)
}

export function roundResult({ target, points, fortune, answers }: RoundInput): RoundResult {
  const retention_factor = retentionFactor(answers)
  const score = points * fortune * retention_factor

  return { target, score, retention_factor, cleared: score >= target }
}

function recallOf({ weight }: { weight: number }): number {
  return Math.exp(-weight)
}
