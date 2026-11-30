import { PALETTE } from './palette'
import { sheenGradient } from './sheen'
import type { FallbackLayer, SheenSpec } from './spec'

const WASHES = PALETTE.wash.map((token) => `var(${token})`).join(', ')

const FACE = [
  `linear-gradient(160deg, color-mix(in oklab, var(${PALETTE.spark}) 35%, transparent), transparent 55%)`,
  `conic-gradient(from 200deg at 42% 48%, ${WASHES})`,
  `var(${PALETTE.base})`
].join(', ')

const OVERLAY = `linear-gradient(125deg, transparent 20%, color-mix(in oklab, var(${PALETTE.spark}) 70%, transparent) 45%, transparent 62%)`

const GLIDE = `linear-gradient(105deg, transparent 20%, color-mix(in srgb, var(${PALETTE.highlight}) 30%, transparent) 50%, transparent 80%)`

export const FACE_LAYER: FallbackLayer = {
  name: 'face',
  place: 'below-ground',
  class: 'inset-0',
  style: { background: FACE }
}

export const HUE_SHIFT_LAYER: FallbackLayer = {
  name: 'hue-shift',
  place: 'below-ground',
  class: 'inset-0 finish-hue-shift',
  style: { background: FACE }
}

export const OVERLAY_LAYER: FallbackLayer = {
  name: 'overlay',
  place: 'below-ground',
  class: 'inset-0 mix-blend-overlay',
  style: { background: OVERLAY }
}

export const GLIDE_LAYER: FallbackLayer = {
  name: 'glide',
  place: 'above-ground',
  class: '-top-[10%] -bottom-[10%] left-0 w-3/5 finish-glide',
  style: { background: GLIDE }
}

export function sheenLayer(sheen: SheenSpec): FallbackLayer {
  const background = sheenGradient(sheen)

  return {
    name: 'sheen',
    place: 'above-content',
    class: 'inset-0 finish-sweep',
    style: { background }
  }
}
