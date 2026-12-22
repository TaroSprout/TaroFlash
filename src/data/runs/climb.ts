import { isBossStage } from '@shared/run-climb'
import type { runs } from '../tables'

export type RunClimb = Pick<typeof runs.$inferSelect, 'stage' | 'tier' | 'moons'>

export type ClimbRound = { cleared: boolean }

export function climbAfter(climb: RunClimb, round: ClimbRound): RunClimb {
  if (!round.cleared) return { stage: 1, tier: 0, moons: [] }

  const { stage, tier, moons } = climb
  const next_tier = isBossStage(stage) ? tier + 1 : tier

  return { stage: stage + 1, tier: next_tier, moons }
}
