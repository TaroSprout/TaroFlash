import { dealRound, type Deal, type Round } from '../round'
import type { Run } from './types'

export function dealFrom(run: Run, { cards, now }: Pick<Deal, 'cards' | 'now'>): Round {
  return dealRound({ cards, stage: run.stage, moons: run.moons, now })
}
