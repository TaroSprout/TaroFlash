import type { Rgb, TokenColors } from '../tokens'

export type FinishBlend = 'multiply' | 'screen' | 'soft-light' | 'color'

export type FinishPass = 'base' | FinishBlend

export type LightPass = { pass: FinishBlend; scale: number }

export type FinishUniforms = {
  u_base: Float32Array
  u_highlight: Float32Array
  u_holo: Float32Array
  u_sheen_col: Float32Array
  u_sheen_pos: Float32Array
}

export type FinishSpec = {
  lights: readonly LightPass[]
  tokens: readonly string[]
  sweep_duration: number
  glsl: string
  uniforms: (colours: TokenColors) => FinishUniforms
}

type Rgba = [number, number, number, number]

const CLEAR: Rgba = [0, 0, 0, 0]
const BLACK: Rgb = [0, 0, 0]

export function premultiply(colour: Rgb, alpha: number): Rgba {
  return [colour[0] * alpha, colour[1] * alpha, colour[2] * alpha, alpha]
}

export function tokenRange(prefix: string, count: number) {
  return Array.from({ length: count }, (_, i) => `${prefix}-${i}`)
}

export function pick(colours: TokenColors, names: readonly string[]) {
  return names.map((name) => colours[name] ?? BLACK)
}

type UniformRows = {
  base: Rgb
  highlight?: Rgb
  holo?: Rgb[]
  sheen: Rgba[]
  stops: number[]
}

export function sheenRow(inner: Rgba[], length: number) {
  const tail = Array.from({ length: length - inner.length - 1 }, () => CLEAR)

  return [CLEAR, ...inner, ...tail]
}

export function toUniforms(rows: UniformRows): FinishUniforms {
  const holo = rows.holo ?? Array.from({ length: 5 }, () => BLACK)
  const holo_flat = holo.flat()
  const sheen = rows.sheen.flat()

  return {
    u_base: new Float32Array(rows.base),
    u_highlight: new Float32Array(rows.highlight ?? BLACK),
    u_holo: new Float32Array(holo_flat),
    u_sheen_col: new Float32Array(sheen),
    u_sheen_pos: new Float32Array(rows.stops)
  }
}
