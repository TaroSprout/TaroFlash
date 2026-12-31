import { clamp } from '@/utils/clamp'
import { findCrossing } from '@/utils/find-crossing'
import type { Axis, Ride, Row, RowPosition } from './arrangement'
import type { Pose } from './pose'
import type { Track } from './track'

export type Grasp = { grip: number; offset: number }

type Press = { x: number; raw: number }

type Pull = { raw: number; distance: number }

const REACH_IN_STOPS = 100
const EMPTY_GRASP: Grasp = { grip: 0, offset: 0 }

export function tracksOf({ x, y }: Row): Track[] {
  return y ? [x, y.track] : [x]
}

export function trackAlong(row: Row, axis: Axis): Track | null {
  if (row.isLocked?.(axis)) return null

  return axis === 'x' ? row.x : (row.y?.track ?? null)
}

export function positionOf({ x, y }: Row): RowPosition {
  return { x: x.at(), y: y?.track.at() ?? 0 }
}

export function graspBox(ride: Ride, { x, raw }: Press): Grasp {
  const look = lookAcross(ride, raw)

  return { grip: (x - look.x) / look.scale, offset: 0 }
}

export function graspBeside(ride: Ride, { x, raw }: Press): Grasp {
  const look = lookAcross(ride, raw)

  return { grip: 0, offset: x - look.x }
}

export function nearestStop(row: Row, x: number): number {
  const at = row.x.at()
  const stops = Array.from({ length: row.x.lastStop() + 1 }, (_, stop) => {
    return { stop, away: Math.abs(lookAcross({ row, stop }, at).x - x) }
  })

  return stops.reduce((best, next) => (next.away < best.away ? next : best)).stop
}

export function rawHolding({ row, stop }: Ride, { grip, offset }: Grasp, x: number): number {
  const range = { from: stop - REACH_IN_STOPS, to: stop + REACH_IN_STOPS }

  function pointerPastGrip(raw: number): number {
    const look = lookAcross({ row, stop }, raw)

    return x - offset - (look.x + grip * look.scale)
  }

  return findCrossing(pointerPastGrip, range)
}

export function rawAfter(row: Row, axis: Axis, { raw, distance }: Pull): number {
  if (axis === 'y') return row.y ? raw + distance / row.y.span : raw

  const rounded = Math.round(raw)
  const last_stop = row.x.lastStop()
  const stop = clamp(rounded, 0, last_stop)
  const x = lookAcross({ row, stop }, raw).x - distance

  return rawHolding({ row, stop }, EMPTY_GRASP, x)
}

function lookAcross({ row, stop }: Ride, x: number): Pose {
  return row.lookAt(stop, { x, y: row.y?.track.selected_stop.value ?? 0 })
}
