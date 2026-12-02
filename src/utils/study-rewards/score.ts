export const CLIPS_PER_PASS = 0.2
export const BASE_FORTUNE = 1

export function forgetChance(recall: number | undefined): number {
  if (recall === undefined || !Number.isFinite(recall)) return 1

  return 1 - recall
}

export function passWeight(recall: number | undefined, target: number): number {
  const allowance = 1 - target

  if (!(allowance > 0)) return 1

  return Math.min(1, forgetChance(recall) / allowance)
}
