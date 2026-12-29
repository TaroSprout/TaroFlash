import { moonPercent } from '@shared/moons'
import type { DealtCard, Round } from './types'

const BASE_POINTS = 5

const WHOLE_PERCENT = 100

export function basePoints({ risk, hardness }: Pick<DealtCard, 'risk' | 'hardness'>): number {
  return Math.round(BASE_POINTS * (1 + risk + hardness))
}

export function payoutOf(round: Pick<Round, 'moons'>, card: DealtCard): number {
  const percent = moonPercent({ ...card, foil: false }, round.moons)

  return (basePoints(card) * (WHOLE_PERCENT + percent)) / WHOLE_PERCENT
}
