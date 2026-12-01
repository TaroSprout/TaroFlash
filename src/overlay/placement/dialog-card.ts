import type { PlacementOption, SheetPlacement, SpacingPoint } from '../types.ts'

export type DialogCardSize = 'sm' | 'md' | 'lg' | 'xl'

export type DialogCardSizeSpec = {
  sheet_below: SpacingPoint
  card_class: string
  content_max_width: string
  content_breakout_max_width: string
}

export type DialogCardPlacement = SheetPlacement & { dialog_card_size: DialogCardSize }

const DIALOG_CARD_SIZES: Record<DialogCardSize, DialogCardSizeSpec> = {
  sm: {
    sheet_below: '160x160',
    card_class: 'w-140 h-110',
    content_max_width: '25rem',
    content_breakout_max_width: '35rem'
  },
  md: {
    sheet_below: '160x160',
    card_class: 'w-150 h-160',
    content_max_width: '32.5rem',
    content_breakout_max_width: '37.5rem'
  },
  lg: {
    sheet_below: '160x208',
    card_class: 'w-160 h-170',
    content_max_width: '37rem',
    content_breakout_max_width: '40rem'
  },
  xl: {
    sheet_below: '240x208',
    card_class: 'w-220 h-160',
    content_max_width: '56rem',
    content_breakout_max_width: '58rem'
  }
}

export function dialogCardPlacement(size: DialogCardSize): DialogCardPlacement {
  const spec = DIALOG_CARD_SIZES[size]

  return { base: 'center', sheet_below: spec.sheet_below, full_bleed: true, dialog_card_size: size }
}

function isDialogCardPlacement(placement: PlacementOption): placement is DialogCardPlacement {
  return typeof placement === 'object' && 'dialog_card_size' in placement
}

export function dialogCardSizeSpec(placement: PlacementOption): DialogCardSizeSpec {
  if (!isDialogCardPlacement(placement)) return DIALOG_CARD_SIZES.md

  return DIALOG_CARD_SIZES[placement.dialog_card_size]
}
