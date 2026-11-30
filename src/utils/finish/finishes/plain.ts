import { SWEEP_EASE, SWEEP_REST } from '../timing'
import type { TokenColors } from '../tokens'
import { sheenLayer } from './fallback'
import { PALETTE } from './palette'
import { SURFACE_UNIFORMS, surfaceValues } from './sheen'
import { defineFinish, pick, type SheenSpec } from './spec'

const TOKENS = [PALETTE.base, PALETTE.spark]

const SHEEN: SheenSpec = { tokens: [PALETTE.spark], alpha: 0.6, stops: [0.34, 0.48, 0.62] }

const SHEEN_LAYER = sheenLayer(SHEEN)

function values(colours: TokenColors) {
  const [base] = pick(colours, TOKENS)

  return surfaceValues(base, SHEEN, colours)
}

export const PLAIN = defineFinish({
  tone: { webgl: 'paper', css: 'paper' },
  tokens: TOKENS,
  sweep: { duration: 1.1, ease: SWEEP_EASE, rest: SWEEP_REST },
  sheen: SHEEN,
  uniforms: SURFACE_UNIFORMS,
  values,
  glsl: '',
  base: 'return vec4(baseFace(l), 1.0);',
  lights: [{ pass: 'screen', scale: 1, glsl: 'return glowLayer(sweepGlow(p));' }],
  fallback: [SHEEN_LAYER]
})
