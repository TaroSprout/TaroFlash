import { clamp } from '@/utils/clamp'
import type { RunClimb, RunRound } from '@type/study-session'
import type { Returning, ReturnBeat } from '../machine/round-return'

export type RoundStop =
  | { kind: 'finished'; stage: number; score: number; target: number }
  | { kind: 'current'; stage: number; target: number | null }
  | { kind: 'locked'; stage: number }

export type StopMotion = 'stamp' | 'flip' | null

export const SIDE_SCALE = 0.86

const STAMPED_BEATS: ReadonlySet<ReturnBeat> = new Set(['stamping', 'stamped', 'gliding'])

export function roundPathOf(climb: RunClimb, target: number | null): RoundStop[] {
  const finished = climb.rounds.map(finishedStopOf)
  const whole_target = target === null ? null : Math.floor(target)

  return [
    ...finished,
    { kind: 'current', stage: climb.stage, target: whole_target },
    { kind: 'locked', stage: climb.stage + 1 }
  ]
}

export function returnPathOf(
  returning: Returning,
  climb: RunClimb,
  target: number | null
): RoundStop[] {
  if (returning.beat === 'revealing') return roundPathOf(climb, target)

  const arriving = roundPathOf(returning.climb, returning.finished.target)
  const shown = STAMPED_BEATS.has(returning.beat) ? stampedPathOf(returning) : arriving
  const beyond: RoundStop = { kind: 'locked', stage: returning.finished.stage + 2 }

  return [...shown, beyond]
}

export function returnIndexOf(returning: Returning): number {
  return returning.climb.rounds.length
}

export function stopMotionOf(returning: Returning | null, index: number): StopMotion {
  if (!returning) return null

  const returned = returnIndexOf(returning)

  if (returning.beat === 'stamping' && index === returned) return 'stamp'
  if (returning.beat === 'revealing' && index === returned + 1) return 'flip'

  return null
}

function stampedPathOf({ climb, finished }: Returning): RoundStop[] {
  const before = climb.rounds.map(finishedStopOf)
  const stamped = finishedStopOf(finished)

  return [...before, stamped, { kind: 'locked', stage: finished.stage + 1 }]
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

function finishedStopOf({ stage, score, target }: RunRound): RoundStop {
  return { kind: 'finished', stage, score: Math.floor(score), target: Math.floor(target) }
}
