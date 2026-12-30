import { dealRound, type Round } from '../round'
import type { RoundDeal, Run } from './types'

export function dealFrom(run: Run, { cards, now }: RoundDeal): Round {
  return dealRound({ cards, stage: run.stage, moons: run.moons, now })
}
