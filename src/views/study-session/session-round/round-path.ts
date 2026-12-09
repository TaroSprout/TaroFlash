export type RoundStop =
  | { kind: 'finished'; score: number; target: number }
  | { kind: 'current'; target: number | null }
  | { kind: 'locked' }

export const SIDE_SCALE = 0.86

const PLACEHOLDER_SCORE = 1340
const PLACEHOLDER_TARGET = 1200

export function roundPathOf(target: number | null): RoundStop[] {
  const finished: RoundStop = {
    kind: 'finished',
    score: PLACEHOLDER_SCORE,
    target: PLACEHOLDER_TARGET
  }

  return [finished, finished, { kind: 'current', target }, { kind: 'locked' }]
}

export function currentIndexOf(stops: readonly RoundStop[]): number {
  const index = stops.findIndex((stop) => stop.kind === 'current')

  return Math.max(index, 0)
}

export function scaleAt(distance: number): number {
  return towardSide(distance, SIDE_SCALE)
}

export function centredIndexOf(scroll_left: number, pitch: number, count: number): number {
  if (count <= 0 || pitch <= 0) return 0

  const nearest = Math.round(scroll_left / pitch)

  return clamp(nearest, 0, count - 1)
}

export function centreLineOf(width: number, pad_start: number, pad_end: number): number {
  return pad_start + (width - pad_start - pad_end) / 2
}

function towardSide(distance: number, side: number): number {
  const clamped = clamp(distance, 0, 1)

  return 1 - (1 - side) * clamped
}

function clamp(value: number, min: number, max: number): number {
  if (value < min) return min

  return value > max ? max : value
}
