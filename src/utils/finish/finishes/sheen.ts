import type { Rgb, TokenColors } from '../tokens'
import { pick, premultiply, type Rgba, type SheenSpec, type UniformSchema } from './spec'

export const SHEEN_SLOTS = 7

export const SHEEN_ANGLE = 115

export const SURFACE_UNIFORMS = {
  u_base: { type: 'vec3' },
  u_sheen_col: { type: 'vec4', size: SHEEN_SLOTS },
  u_sheen_pos: { type: 'float', size: SHEEN_SLOTS }
} as const satisfies UniformSchema

const CLEAR: Rgba = [0, 0, 0, 0]

function padded<T>(row: readonly T[], filler: T) {
  const tail = Array.from({ length: SHEEN_SLOTS - row.length }, () => filler)

  return [...row, ...tail]
}

function percent(fraction: number) {
  const tenths = Math.round(fraction * 1000)

  return `${tenths / 10}%`
}

export function sheenFits(sheen: SheenSpec) {
  return sheen.stops.length === sheen.tokens.length + 2 && sheen.stops.length <= SHEEN_SLOTS
}

export function surfaceValues(base: Rgb, sheen: SheenSpec, colours: TokenColors) {
  const inner = pick(colours, sheen.tokens).map((colour) => premultiply(colour, sheen.alpha))
  const columns = padded([CLEAR, ...inner, CLEAR], CLEAR)
  const stops = padded(sheen.stops, sheen.stops[sheen.stops.length - 1])
  const flat = columns.flat()

  return {
    u_base: new Float32Array(base),
    u_sheen_col: new Float32Array(flat),
    u_sheen_pos: new Float32Array(stops)
  }
}

export function sheenGradient(sheen: SheenSpec) {
  const [lead, ...rest] = sheen.stops
  const alpha = percent(sheen.alpha)
  const inner = sheen.tokens.map(
    (token, i) => `color-mix(in srgb, var(${token}) ${alpha}, transparent) ${percent(rest[i])}`
  )
  const tail = percent(rest[rest.length - 1])

  return `linear-gradient(${SHEEN_ANGLE}deg, transparent ${percent(lead)}, ${inner.join(', ')}, transparent ${tail})`
}
