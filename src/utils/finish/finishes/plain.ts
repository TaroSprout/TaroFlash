import type { TokenColors } from '../tokens'
import { pick, premultiply, sheenRow, toUniforms, type FinishSpec } from './sheen'

const TOKENS = ['--finish-base', '--finish-spark'] as const

const STOPS = [0.34, 0.48, 0.48, 0.48, 0.48, 0.48, 0.62]

const GLSL = `
vec4 shade(vec2 p, vec2 uv, float aspect, vec2 view, vec3 l) {
#if defined(PASS_BASE)
  return vec4(baseFace(l), 1.0);
#else
  return glowLayer(sweepGlow(p));
#endif
}
`

function uniforms(colours: TokenColors) {
  const [base, spark] = pick(colours, TOKENS)
  const glow = premultiply(spark, 0.6)
  const sheen = sheenRow([glow, glow, glow, glow, glow], STOPS.length)

  return toUniforms({ base, sheen, stops: STOPS })
}

export const PLAIN: FinishSpec = {
  lights: [{ pass: 'screen', scale: 1 }],
  tokens: TOKENS,
  sweep_duration: 1.1,
  glsl: GLSL,
  uniforms
}
