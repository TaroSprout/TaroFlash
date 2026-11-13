import type { PlacementOption, SheetPoint } from '@/overlay/types'

export type DialogCardSize = 'sm' | 'md' | 'lg'

const SIZE_SHEET_POINT: Record<DialogCardSize, SheetPoint> = {
  sm: '160x160',
  md: '160x160',
  lg: '160x208'
}

export function dialogCardPlacement(size: DialogCardSize = 'md'): PlacementOption {
  return { base: 'center', sheet_below: SIZE_SHEET_POINT[size], full_bleed: true }
}
