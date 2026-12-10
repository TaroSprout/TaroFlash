import { addFortune, type PayoutFiring } from '@shared/powerups'
import { sessionScore } from '@shared/rewards'
import type { Payout, RoundScore } from './types.ts'

export function startScore(): RoundScore {
  return { points: 0, fortune: sessionScore.base_fortune }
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
