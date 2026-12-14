import { passPoints, type PassForecast } from '@shared/rewards'
import type { RoundResult } from '@type/study-session'

export const BOSS_EVERY = 3

const OPENING_FACTOR = 0.72

const MIDDLE_RISE = 1.12

const GROUP_GROWTH = 1.32

type RoundInput = {
  target: number
  points: number
  fortune: number
}

type DealtForecast = PassForecast & { recall: number }

export function roundTarget(dealt: readonly DealtForecast[], stage: number): number {
  const baseline = dealt.reduce((sum, card) => sum + card.recall * passPoints(card), 0)

  return baseline * stageFactor(stage)
}

export function isBossStage(stage: number): boolean {
  return stage % BOSS_EVERY === 0
}

export function roundResult({ target, points, fortune }: RoundInput): RoundResult {
  const score = points * fortune

  return { target, score, cleared: score >= target }
}

function stageFactor(stage: number): number {
  const groups_cleared = Math.floor((stage - 1) / BOSS_EVERY)
  const opener = OPENING_FACTOR * GROUP_GROWTH ** groups_cleared

  if (isBossStage(stage)) return opener * GROUP_GROWTH

  return isOpeningStage(stage) ? opener : opener * MIDDLE_RISE
}

function isOpeningStage(stage: number): boolean {
  return stage % BOSS_EVERY === 1
}
