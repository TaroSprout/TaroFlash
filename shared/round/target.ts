import { passPoints, type PassForecast } from '@shared/rewards'
import type { RoundResult } from './types.ts'

export const BOSS_TARGET_GROWTH = 1.25

export const BOSS_EVERY = 3

type RoundInput = {
  target: number
  points: number
  fortune: number
}

type DealtForecast = PassForecast & { recall: number }

export function roundTarget(dealt: readonly DealtForecast[], tier: number): number {
  const baseline = dealt.reduce((sum, card) => sum + card.recall * passPoints(card), 0)

  return baseline * BOSS_TARGET_GROWTH ** tier
}

export function isBossStage(stage: number): boolean {
  return stage % BOSS_EVERY === 0
}

export function roundResult({ target, points, fortune }: RoundInput): RoundResult {
  const score = points * fortune

  return { target, score, cleared: score >= target }
}
