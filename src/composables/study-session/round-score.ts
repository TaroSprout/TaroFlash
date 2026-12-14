import { moonPercent, type MoonKey } from '@shared/moons'
import { addFortune, type PayoutFiring } from '@shared/powerups'
import { basePoints, foilFactor, scoreLadder } from '@shared/rewards'
import type { RoundScore } from '@type/study-session'
import type { DealtCard, Payout } from './round-types'

const WHOLE_PERCENT = 100

const NO_RAISE: RoundScore = { points: 0, fortune: 0 }

export const NO_PAYOUT: Payout = { points: 0, steps: [], total: NO_RAISE }

export function startScore(): RoundScore {
  return { points: 0, fortune: scoreLadder.base_fortune }
}

export function cardPoints(card: DealtCard, moons: readonly MoonKey[]): number {
  const base = basePoints(card)
  const raised = base + (base * moonPercent(card, moons)) / WHOLE_PERCENT

  return raised * foilFactor(card)
}

export function payoutOf(points: number, firings: readonly PayoutFiring[]): Payout {
  const steps = firings.map((firing, index) => {
    const fired = firings.slice(0, index + 1)

    return { firing, total: totalOf(points, fired) }
  })

  return { points, steps, total: totalOf(points, firings) }
}

export function scoreCard(score: RoundScore, payout: Payout): RoundScore {
  const firings = payout.steps.map((step) => step.firing)

  return {
    points: score.points + payout.points + raisedPoints(firings),
    fortune: firings.reduce(foldFiring, score.fortune)
  }
}

function totalOf(points: number, firings: readonly PayoutFiring[]): RoundScore {
  return { points: points + raisedPoints(firings), fortune: firings.reduce(foldFiring, 0) }
}

function raisedPoints(firings: readonly PayoutFiring[]): number {
  return firings.reduce((sum, firing) => sum + firing.points, 0)
}

function foldFiring(fortune: number, firing: PayoutFiring): number {
  return addFortune(fortune, firing.fortune)
}
