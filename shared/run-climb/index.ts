export const BOSS_EVERY = 3

const OPENING_FACTOR = 0.72

const MIDDLE_RISE = 1.12

const GROUP_GROWTH = 1.32

export function isBossStage(stage: number): boolean {
  return stage % BOSS_EVERY === 0
}

export function stageFactor(stage: number): number {
  const groups_cleared = Math.floor((stage - 1) / BOSS_EVERY)
  const opener = OPENING_FACTOR * GROUP_GROWTH ** groups_cleared

  if (isBossStage(stage)) return opener * GROUP_GROWTH

  return isOpeningStage(stage) ? opener : opener * MIDDLE_RISE
}

function isOpeningStage(stage: number): boolean {
  return stage % BOSS_EVERY === 1
}
