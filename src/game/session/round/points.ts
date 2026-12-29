import { moonPercent } from '@shared/moons'
import { firingsOn } from './firings'
import type { DealtCard, Round } from './types'

const BASE_POINTS = 5

const WHOLE_PERCENT = 100

export function basePoints({ risk, hardness }: Pick<DealtCard, 'risk' | 'hardness'>): number {
  return Math.round(BASE_POINTS * (1 + risk + hardness))
}

export function payoutOf(round: Pick<Round, 'moons' | 'loadout'>, card: DealtCard): number {
  const moons = moonPercent({ ...card, foil: false }, round.moons)
  const power_ups = firingsOn(round, card).reduce((sum, { percent }) => sum + percent, 0)
  const raised = basePoints(card) * (WHOLE_PERCENT + moons) * (WHOLE_PERCENT + power_ups)

  return raised / WHOLE_PERCENT ** 2
}
