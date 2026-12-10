import { FOIL_POINTS_FACTOR } from './card-mods.ts'

const MIN_DIFFICULTY = 1
const MAX_DIFFICULTY = 10
const NEW_CARD_DIFFICULTY = (MIN_DIFFICULTY + MAX_DIFFICULTY) / 2

export type PassForecast = { weight: number; difficulty_factor: number; foil: boolean }

export const POINTS_PER_PASS = 200
export const PASS_DIFFICULTY_FLOOR = 0.25
export const HARD_CARD_DIFFICULTY = 7

export function difficultyFactor(difficulty: number | undefined): number {
  const level = difficulty ?? NEW_CARD_DIFFICULTY
  const floored = Math.max(MIN_DIFFICULTY, level)
  const clamped = Math.min(MAX_DIFFICULTY, floored)
  const span = (clamped - MIN_DIFFICULTY) / (MAX_DIFFICULTY - MIN_DIFFICULTY)

  return PASS_DIFFICULTY_FLOOR + (1 - PASS_DIFFICULTY_FLOOR) * span
}

export function isHardCard(difficulty: number | undefined): boolean {
  return difficulty !== undefined && difficulty >= HARD_CARD_DIFFICULTY
}

export function passPoints({ weight, difficulty_factor, foil }: PassForecast): number {
  const factor = foil ? FOIL_POINTS_FACTOR : 1

  return weight * difficulty_factor * POINTS_PER_PASS * factor
}
