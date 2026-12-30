import type { Random } from '@/utils/shuffle'
import type { RoundResult } from '@type/study-session'
import { nextDeal } from './next-deal'
import type { Run } from './types'

const FIRST_STAGE = 1

const STARTING_SLOTS = 3

export function openRun(random: Random = Math.random): Run {
  const deal = nextDeal([], random)

  return {
    stage: FIRST_STAGE,
    slots: STARTING_SLOTS,
    power_ups: [],
    moons: [],
    fortune: 0,
    next_id: 1,
    ...deal
  }
}

export function runAfter(
  run: Run,
  { cleared }: Pick<RoundResult, 'cleared'>,
  random: Random = Math.random
): Run {
  if (!cleared) return openRun(random)

  const deal = nextDeal(run.animals_left, random)

  return { ...run, ...deal, stage: run.stage + 1 }
}
