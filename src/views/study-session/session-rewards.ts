export const PASSES_PER_CLIP = 5
export const MIN_DIFFICULTY = 1

const MID_LEVEL_DIFFICULTY = 4
const TOP_LEVEL_DIFFICULTY = 7

export function bonusLevel(difficulties: readonly number[]): number {
  if (difficulties.length === 0) return 0

  const total = difficulties.reduce(
    (sum, difficulty) => sum + Math.max(difficulty, MIN_DIFFICULTY),
    0
  )
  const average = total / difficulties.length

  if (average < MID_LEVEL_DIFFICULTY) return 1
  if (average < TOP_LEVEL_DIFFICULTY) return 2

  return 3
}

export function clipCounts(pass_count: number): number[] {
  const clips = Math.floor(pass_count / PASSES_PER_CLIP)

  return Array.from({ length: clips }, (_, clip) => (clip + 1) * PASSES_PER_CLIP)
}
