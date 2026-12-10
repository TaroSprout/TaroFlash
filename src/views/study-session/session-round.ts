import { passPoints, type PassForecast } from '@shared/rewards'
import type { RoundResult } from '@type/study-session'

const BOSS_TARGET_GROWTH = 1.25

type RoundInput = {
  target: number
  points: number
  fortune: number
}

export function roundTarget(dealt: readonly PassForecast[], tier: number): number {
  const baseline = dealt.reduce((sum, card) => sum + recallOf(card) * passPoints(card), 0)

  return baseline * BOSS_TARGET_GROWTH ** tier
}

export function roundResult({ target, points, fortune }: RoundInput): RoundResult {
  const score = points * fortune

  return { target, score, cleared: score >= target }
}

function recallOf({ weight }: { weight: number }): number {
  return Math.exp(-weight)
}
