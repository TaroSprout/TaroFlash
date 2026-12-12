import { clamp } from '@/utils/clamp'
import type { RunClimb, RunRound } from '@type/study-session'

export type RoundStop =
  | { kind: 'finished'; stage: number; score: number; target: number }
  | { kind: 'current'; stage: number; target: number | null }
  | { kind: 'locked'; stage: number }

export const SIDE_SCALE = 0.86
export const LIFT_DISTANCE = 36

const LIFT_REACH = 0.5

export function roundPathOf(climb: RunClimb, target: number | null): RoundStop[] {
  const finished = climb.rounds.map(finishedStopOf)
  const whole_target = target === null ? null : Math.floor(target)

  return [
    ...finished,
    { kind: 'current', stage: climb.stage, target: whole_target },
    { kind: 'locked', stage: climb.stage + 1 }
  ]
}

export function currentIndexOf(stops: readonly RoundStop[]): number {
  const index = stops.findIndex((stop) => stop.kind === 'current')

  return Math.max(index, 0)
}

export function scaleAt(distance: number): number {
  return towardSide(distance, SIDE_SCALE)
}

export function liftAt(distance: number): number {
  const reach = clamp(Math.abs(distance) / LIFT_REACH, 0, 1)

  return (1 + Math.cos(Math.PI * reach)) / 2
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

export function finishedStopOf({ stage, score, target }: RunRound): RoundStop {
  return { kind: 'finished', stage, score: Math.floor(score), target: Math.floor(target) }
}
