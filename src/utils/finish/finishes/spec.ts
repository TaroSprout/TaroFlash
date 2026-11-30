import type { SweepTiming } from '../timing'
import type { Rgb, TokenColors } from '../tokens'

export type FinishBlend = 'multiply' | 'screen' | 'soft-light' | 'color'

export type FinishPass = 'base' | FinishBlend

export type FinishRender = 'webgl' | 'css'

export type FinishTone = 'paper' | 'foil' | 'holo'

export type LightPass = { pass: FinishBlend; scale: number; glsl: string }

export type UniformType = 'float' | 'vec2' | 'vec3' | 'vec4'

export type UniformDecl = { type: UniformType; size?: number }

export type UniformSchema = Record<string, UniformDecl>

export type UniformValues<S extends UniformSchema = UniformSchema> = {
  [K in keyof S]: Float32Array
}

export type SheenSpec = {
  tokens: readonly string[]
  alpha: number
  stops: readonly number[]
}

export type FallbackPlace = 'below-ground' | 'above-ground' | 'above-content'

export type FallbackLayer = {
  name: string
  place: FallbackPlace
  class: string
  style: Record<string, string>
}

export type FinishSpec<S extends UniformSchema = UniformSchema> = {
  tone: Record<FinishRender, FinishTone>
  tokens: readonly string[]
  sweep: SweepTiming
  sheen: SheenSpec
  uniforms: S
  values: (colours: TokenColors) => UniformValues<S>
  glsl: string
  base: string
  lights: readonly LightPass[]
  fallback: readonly FallbackLayer[]
}

export type Rgba = [number, number, number, number]

const BLACK: Rgb = [0, 0, 0]

const COMPONENTS: Record<UniformType, number> = { float: 1, vec2: 2, vec3: 3, vec4: 4 }

export function defineFinish<S extends UniformSchema>(spec: FinishSpec<S>): FinishSpec {
  return spec
}

export function premultiply(colour: Rgb, alpha: number): Rgba {
  return [colour[0] * alpha, colour[1] * alpha, colour[2] * alpha, alpha]
}

export function tokenRange(prefix: string, count: number) {
  return Array.from({ length: count }, (_, i) => `${prefix}-${i}`)
}

export function pick(colours: TokenColors, names: readonly string[]) {
  return names.map((name) => colours[name] ?? BLACK)
}

export function uniformLength(decl: UniformDecl) {
  return COMPONENTS[decl.type] * (decl.size ?? 1)
}

export function uniformDeclaration(name: string, decl: UniformDecl) {
  const size = decl.size === undefined ? '' : `[${decl.size}]`

  return `uniform ${decl.type} ${name}${size};`
}

export function misfitUniforms(spec: FinishSpec, values: UniformValues) {
  const declared = Object.entries(spec.uniforms)

  return declared
    .filter(([name, decl]) => values[name]?.length !== uniformLength(decl))
    .map(([name]) => name)
}
