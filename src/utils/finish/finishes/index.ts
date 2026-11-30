import { FOIL } from './foil'
import { HOLO } from './holo'
import { PLAIN } from './plain'
import type { FallbackPlace, FinishBlend, FinishPass, FinishSpec } from './spec'

export type {
  FallbackLayer,
  FallbackPlace,
  FinishBlend,
  FinishPass,
  FinishRender,
  FinishSpec,
  FinishTone,
  LightPass,
  UniformDecl,
  UniformSchema,
  UniformType,
  UniformValues
} from './spec'

export type FinishName = 'plain' | 'foil' | 'holo'

export const FINISHES: Record<FinishName, FinishSpec> = {
  plain: PLAIN,
  foil: FOIL,
  holo: HOLO
}

export const BLEND_CLASSES: Record<FinishBlend, string> = {
  multiply: 'mix-blend-multiply',
  screen: 'mix-blend-screen',
  'soft-light': 'mix-blend-soft-light',
  color: 'mix-blend-color'
}

export function finishPasses(finish: FinishName) {
  const lights = FINISHES[finish].lights.map((light) => light.pass)
  const passes: FinishPass[] = ['base', ...lights]

  return passes
}

export function passBody(spec: FinishSpec, pass: FinishPass) {
  if (pass === 'base') return spec.base

  return spec.lights.find((light) => light.pass === pass)?.glsl ?? null
}

export function fallbackAt(finish: FinishName, place: FallbackPlace) {
  return FINISHES[finish].fallback.filter((layer) => layer.place === place)
}

export function sweepStyle(finish: FinishName): Record<string, string> {
  const { duration, ease, rest } = FINISHES[finish].sweep
  const travel = Math.round(rest * 100)

  return {
    '--finish-sweep-duration': `${duration}s`,
    '--finish-sweep-ease': `cubic-bezier(${ease.join(', ')})`,
    '--finish-sweep-rest': `${travel}%`
  }
}
