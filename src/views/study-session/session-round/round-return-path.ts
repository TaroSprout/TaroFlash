import { finishedStopOf, roundPathOf, type RoundStop } from './round-path'
import type { RunClimb } from '@type/study-session'
import type { Returning, ReturnBeat } from '../machine/round-return'

export type StopMotion = 'stamp' | 'flip' | null

const STAMPED_BEATS: ReadonlySet<ReturnBeat> = new Set(['stamping', 'stamped', 'gliding'])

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
