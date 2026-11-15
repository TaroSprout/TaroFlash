import type { PlacementOption } from '../types'
import { isFullBleed, sheetPointOf } from './resolve'

export type CenterMotion = 'rise' | 'pop'

const CENTER_SURFACE_CLASS =
  'pointer-events-none absolute inset-0 flex items-center justify-center overlay-downgrade:pointer-events-auto overlay-downgrade:flex-col overlay-downgrade:justify-start overlay-downgrade:overflow-y-auto overlay-downgrade:overscroll-y-contain overlay-downgrade:[--overlay-downgraded:1]'

const CENTER_PADDED_CLASS =
  'pt-safe-0 px-safe-0 pb-keyboard overlay-downgrade:pt-safe-4 overlay-downgrade-flush:px-0 overlay-downgrade-flush:pt-0 overlay-downgrade-flush:pb-keyboard-only'

const CENTER_FULL_BLEED_CLASS = 'pb-keyboard-only'

export function centerSurfaceClass(placement: PlacementOption): string {
  const padding = isFullBleed(placement) ? CENTER_FULL_BLEED_CLASS : CENTER_PADDED_CLASS

  return `${CENTER_SURFACE_CLASS} ${padding}`
}

export function centerMotion(placement: PlacementOption): CenterMotion {
  if (!sheetPointOf(placement) || isFullBleed(placement)) return 'pop'

  return 'rise'
}
