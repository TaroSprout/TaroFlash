import { FOIL_POINTS_FACTOR, POINTS_PER_PASS } from '@shared/rewards'
import type { RoundResult } from '@type/study-session'
import type { Forecast } from './session-record-types'

const BOSS_TARGET_GROWTH = 1.25

type RoundInput = {
  target: number
  points: number
  fortune: number
}

export function passPoints({ weight, difficulty_factor, foil }: Forecast): number {
  const factor = foil ? FOIL_POINTS_FACTOR : 1

  return weight * difficulty_factor * POINTS_PER_PASS * factor
}

export function roundTarget(dealt: readonly Forecast[], tier: number): number {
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
