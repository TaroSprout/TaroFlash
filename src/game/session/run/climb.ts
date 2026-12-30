import type { RoundResult } from '@type/study-session'
import type { Run } from './types'

const FIRST_STAGE = 1

const STARTING_SLOTS = 3

export function openRun(): Run {
  return {
    stage: FIRST_STAGE,
    slots: STARTING_SLOTS,
    power_ups: [],
    moons: [],
    fortune: 0,
    next_id: 1
  }
}

export function runAfter(run: Run, { cleared }: Pick<RoundResult, 'cleared'>): Run {
  if (!cleared) return openRun()

  return { ...run, stage: run.stage + 1 }
}
