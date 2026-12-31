export type CardSize = { width: number; height: number }

export const LARGE_CARD = { width: 314, height: 359 }

export const MEDIUM_CARD = { width: 134, height: 153 }

export const MEDIUM_CARD_SCALE = MEDIUM_CARD.width / LARGE_CARD.width

const LARGE_CLOTH_FROM = 600
const SMALL_CLOTH_SCALE = 0.85

export function isSmallCloth(table_width: number): boolean {
  return table_width < LARGE_CLOTH_FROM
}

export function largeCardScale(table_width: number): number {
  return isSmallCloth(table_width) ? SMALL_CLOTH_SCALE : 1
}
