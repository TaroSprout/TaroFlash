import { clamp } from '@/utils/clamp'
import { findCrossing } from '@/utils/find-crossing'
import { hasSameValues } from '@/utils/object'
import type { Row, RowPosition } from './arrangement'
import type { SlidObstacle } from './obstacle'

export type Corner = Pick<SlidObstacle, 'left' | 'bottom'>

type Shrink = { shared: number; own: number }

type Measured = Corner & { last_across: number; last_down: number }

type Measuring = { row: Row; corner: Corner; down: number; furthest: number }

type Part = { stop: number; index: number }

const SMALLEST_FIT = 0.25
const REACH_IN_STOPS = 100
const MEASURED_KEYS = ['left', 'bottom', 'last_across', 'last_down'] as const

export function shrinkClear(row: Row, cornerNow: () => Corner) {
  let measured: Measured | undefined
  let shrinks: readonly Shrink[] = []

  function shrinksFor({ left, bottom }: Corner): readonly Shrink[] {
    const last_across = row.x.lastStop()
    const last_down = row.y?.track.lastStop() ?? 0
    const latest = { left, bottom, last_across, last_down }

    if (measured && hasSameValues(measured, latest, MEASURED_KEYS)) return shrinks

    measured = latest
    shrinks = shrinksDown(row, latest)

    return shrinks
  }

  return (stop: number, { x, y }: RowPosition): number => {
    const corner = cornerNow()

    if (!Number.isFinite(corner.left)) return 1

    const shrinks_down = shrinksFor(corner)
    const depth = clamp(y, 0, shrinks_down.length - 1)
    const before = Math.floor(depth)
    const after = Math.ceil(depth)

    const nearness = clamp(1 - Math.abs(stop - x), 0, 1)
    const shrink_before = shrinkNear(shrinks_down[before], nearness)
    const shrink_after = shrinkNear(shrinks_down[after], nearness)

    return blend(shrink_before, shrink_after, depth - before)
  }
}

export function middleOf(row: Row, stop: number, at: RowPosition): number {
  return row.lookAt(stop, { ...at, x: stop }).x
}

function shrinksDown(row: Row, { last_down, ...corner }: Measured): Shrink[] {
  let shared = 1

  return stopsTo(last_down).map((down) => {
    const is_locked = row.isLocked?.('x', down) ?? false
    const furthest = is_locked ? 0 : REACH_IN_STOPS
    const own = tightestFit({ row, corner, down, furthest })

    if (!is_locked) shared = own

    return { shared, own }
  })
}

function tightestFit(measuring: Measuring): number {
  const { row, down } = measuring
  const last_across = row.x.lastStop()

  const fits = stopsTo(last_across).flatMap((stop) => {
    const parts = row.reachAt(stop, { x: stop, y: down })

    return parts.map((_, index) => fitOf({ stop, index }, measuring))
  })

  const tightest = Math.min(...fits)

  return clamp(tightest, SMALLEST_FIT, 1)
}

function fitOf({ stop, index }: Part, { row, corner, down, furthest }: Measuring): number {
  const middle = middleOf(row, stop, { x: stop, y: down })

  function fitsAt(distance: number) {
    const at = { x: stop - distance, y: down }
    const look = row.lookAt(stop, at)
    const part = row.reachAt(stop, at)[index]
    const reach_right = Math.max(0, look.x - middle + part.right * look.scale)
    const reach_up = Math.max(0, -part.top * look.scale)

    return {
      beside: (corner.left - middle) / reach_right,
      below: (look.y - corner.bottom) / reach_up
    }
  }

  function roomLeftBelow(distance: number): number {
    const { beside, below } = fitsAt(distance)

    return below - beside
  }

  const tightest = findCrossing(roomLeftBelow, { from: 0, to: furthest })
  const { beside, below } = fitsAt(tightest)

  return Math.max(beside, below)
}

function stopsTo(last: number): number[] {
  return Array.from({ length: last + 1 }, (_, stop) => stop)
}

function shrinkNear({ shared, own }: Shrink, nearness: number): number {
  return blend(shared, own, nearness)
}

function blend(from: number, to: number, share: number): number {
  return from + (to - from) * share
}
