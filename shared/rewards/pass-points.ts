const MIN_DIFFICULTY = 1
const MAX_DIFFICULTY = 10
const NEW_CARD_DIFFICULTY = (MIN_DIFFICULTY + MAX_DIFFICULTY) / 2

export const POINTS_PER_PASS = 200
export const PASS_DIFFICULTY_FLOOR = 0.25

export function difficultyFactor(difficulty: number | undefined): number {
  const level = difficulty ?? NEW_CARD_DIFFICULTY
  const floored = Math.max(MIN_DIFFICULTY, level)
  const clamped = Math.min(MAX_DIFFICULTY, floored)
  const span = (clamped - MIN_DIFFICULTY) / (MAX_DIFFICULTY - MIN_DIFFICULTY)

  return PASS_DIFFICULTY_FLOOR + (1 - PASS_DIFFICULTY_FLOOR) * span
}
