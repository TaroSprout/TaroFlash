export const BOSS_EVERY = 3

export function isBossStage(stage: number): boolean {
  return stage % BOSS_EVERY === 0
}
