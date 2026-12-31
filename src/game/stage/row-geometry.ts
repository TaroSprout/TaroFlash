import { clamp } from '@/utils/clamp'
import { findCrossing } from '@/utils/find-crossing'
import type { Ride, Row } from './arrangement'

export type Grasp = { grip: number; offset: number }

type Press = { x: number; raw: number }

type Pull = { raw: number; distance: number }

const REACH_IN_STOPS = 100
const EMPTY_GRASP: Grasp = { grip: 0, offset: 0 }

export function graspBox({ row, stop }: Ride, { x, raw }: Press): Grasp {
  const look = row.lookAt(stop, raw)

  return { grip: (x - look.x) / look.scale, offset: 0 }
}

export function graspBeside({ row, stop }: Ride, { x, raw }: Press): Grasp {
  const look = row.lookAt(stop, raw)

  return { grip: 0, offset: x - look.x }
}

export function nearestStop({ track, lookAt }: Row, x: number): number {
  const at = track.at()
  const stops = Array.from({ length: track.lastStop() + 1 }, (_, stop) => {
    return { stop, away: Math.abs(lookAt(stop, at).x - x) }
  })

  return stops.reduce((best, next) => (next.away < best.away ? next : best)).stop
}

export function rawHolding({ row, stop }: Ride, { grip, offset }: Grasp, x: number): number {
  const range = { from: stop - REACH_IN_STOPS, to: stop + REACH_IN_STOPS }

  function pointerPastGrip(raw: number): number {
    const look = row.lookAt(stop, raw)

    return x - offset - (look.x + grip * look.scale)
  }

  return findCrossing(pointerPastGrip, range)
}

export function rawAfter(row: Row, { raw, distance }: Pull): number {
  const rounded = Math.round(raw)
  const last_stop = row.track.lastStop()
  const stop = clamp(rounded, 0, last_stop)
  const x = row.lookAt(stop, raw).x - distance

  return rawHolding({ row, stop }, EMPTY_GRASP, x)
}
