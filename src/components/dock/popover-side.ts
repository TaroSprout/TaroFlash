import type { LayoutMode } from '@/layout-context/frame-rule'

export type PopoverSide = 'above' | 'left' | 'none'

const SIDES: Record<LayoutMode, PopoverSide> = {
  'bottom-dock': 'above',
  'side-dock': 'left',
  desktop: 'none'
}

export function popoverSide(mode: LayoutMode | undefined): PopoverSide {
  if (!mode) return 'none'

  return SIDES[mode]
}
