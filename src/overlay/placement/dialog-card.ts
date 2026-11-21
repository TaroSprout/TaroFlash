import type { PlacementOption, SpacingPoint } from '../types.ts'

export type DialogCardSize = 'sm' | 'md' | 'lg'

const SIZE_SHEET_POINT: Record<DialogCardSize, SpacingPoint> = {
  sm: '160x160',
  md: '160x160',
  lg: '160x208'
}

export function dialogCardPlacement(size: DialogCardSize = 'md'): PlacementOption {
  return { base: 'center', sheet_below: SIZE_SHEET_POINT[size], full_bleed: true }
}
