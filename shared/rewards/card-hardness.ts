import { unitOf } from './unit.ts'

export type LapseRecord = { lapses: number; reps: number }

export const LAPSE_PRIOR_LAPSES = 0.6
export const LAPSE_PRIOR_REPS = 4
export const HARDNESS_LAPSE_FLOOR = 0.05
export const HARDNESS_LAPSE_SPAN = 0.4
export const HARDNESS_RATINGS = 5
export const HARD_CARD_RATING = 4

export function lapseRate({ lapses, reps }: LapseRecord): number {
  const failed = Math.max(0, lapses) + LAPSE_PRIOR_LAPSES
  const seen = Math.max(0, reps) + LAPSE_PRIOR_REPS

  return failed / seen
}

export function cardHardness(record: LapseRecord): number {
  const rate = lapseRate(record)

  return unitOf((rate - HARDNESS_LAPSE_FLOOR) / HARDNESS_LAPSE_SPAN)
}

export function hardnessRating(hardness: number): number {
  const band = Math.floor(unitOf(hardness) * HARDNESS_RATINGS)

  return Math.min(HARDNESS_RATINGS, 1 + band)
}

export function isHardCard(hardness: number): boolean {
  return hardnessRating(hardness) >= HARD_CARD_RATING
}
