import { passPoints, type PassForecast } from '@shared/rewards'
import { stageFactor } from '@shared/run-climb'
import type { RoundScore } from '@type/study-session'
import type { RoundStanding } from './round-types'

type DealtForecast = PassForecast & { recall: number }

export function roundTarget(dealt: readonly DealtForecast[], stage: number): number {
  const baseline = dealt.reduce((sum, card) => sum + card.recall * passPoints(card), 0)

  return baseline * stageFactor(stage)
}

export function standingAt(target: number, { points, fortune }: RoundScore): RoundStanding {
  const score = points * fortune

  return { points, fortune, target, score, reached: target > 0 && score >= target }
}
