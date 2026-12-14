import { moonPercent, type MoonKey } from '@shared/moons'
import { addFortune, type PayoutFiring } from '@shared/powerups'
import { basePoints, foilFactor, scoreLadder } from '@shared/rewards'
import type { RoundScore } from '@type/study-session'
import type { DealtCard, Payout } from './round-types'

const WHOLE_PERCENT = 100

export function startScore(): RoundScore {
  return { points: 0, fortune: scoreLadder.base_fortune }
}

export function cardPoints(card: DealtCard, moons: readonly MoonKey[]): number {
  const base = basePoints(card)
  const raised = base + (base * moonPercent(card, moons)) / WHOLE_PERCENT

  return raised * foilFactor(card)
}

export function scoreCard(score: RoundScore, payout: Payout): RoundScore {
  const raised = payout.firings.reduce((sum, firing) => sum + firing.points, 0)

  return {
    points: score.points + payout.points + raised,
    fortune: payout.firings.reduce(foldFiring, score.fortune)
  }
}

function foldFiring(fortune: number, firing: PayoutFiring): number {
  return addFortune(fortune, firing.fortune)
}
