import { FOIL } from './foil'
import { HOLO } from './holo'
import { PLAIN } from './plain'
import type { FinishBlend, FinishPass, FinishSpec } from './sheen'

export type { FinishBlend, FinishPass, FinishSpec, FinishUniforms, LightPass } from './sheen'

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
