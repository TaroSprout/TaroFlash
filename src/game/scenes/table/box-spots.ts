import { BODY, LID_RISE } from '@/game/components/box/size'
import { POUCH_GAP, pouchCorner } from '@/game/fixture-places'
import { mockedSize, type MockedSizes } from '@/game/mocked-size'
import type { Placement, Spot, TableSpace } from '@/game/stage'
import { clamp } from '@/utils/clamp'
import { findCrossing, type Range } from '@/utils/find-crossing'

type RowSize = { selected: number; closed: number; between: number; beside: number }

const SELECTED: MockedSizes = {
  mobile: 180,
  duo_portrait: 210,
  desktop: 230,
  duo_closed: 138.4,
  duo_landscape: 162
}
const CLOSED: MockedSizes = {
  mobile: 126,
  duo_portrait: 148,
  desktop: 168,
  duo_closed: 104.3,
  duo_landscape: 120
}
const BETWEEN: MockedSizes = {
  mobile: 16,
  duo_portrait: 16,
  desktop: 24,
  duo_closed: 12.8,
  duo_landscape: 16
}
const BESIDE: MockedSizes = {
  mobile: 26,
  duo_portrait: 30,
  desktop: 40,
  duo_closed: 21.6,
  duo_landscape: 28
}

const SMALLEST_FIT = 0.25
const NEARLY_SETTLED = 0.1
const STUDY_FROM_BOTTOM = 60.5

export function rowSpots(space: TableSpace): (steps: number) => Omit<Placement, 'depth'> {
  const size = rowSize(space)
  const fit = fitBesidePouch(size, space)
  const middle = { x: space.width / 2, y: space.height / 2, tilt: 0 }

  return (steps) => {
    const distance = Math.abs(steps)
    const { width, away } = boxOut(size, distance)

    return {
      ...middle,
      x: middle.x + Math.sign(steps) * away * fit,
      scale: (width / BODY.width) * fit
    }
  }
}

export function isNearlySettled(steps: number): boolean {
  return Math.abs(steps) <= NEARLY_SETTLED
}

export function studySpot({ width, height }: TableSpace): Spot {
  return { x: width / 2, y: height - STUDY_FROM_BOTTOM }
}

function rowSize(space: TableSpace): RowSize {
  return {
    selected: mockedSize(SELECTED, space),
    closed: mockedSize(CLOSED, space),
    between: mockedSize(BETWEEN, space),
    beside: mockedSize(BESIDE, space)
  }
}

function boxOut({ selected, closed, between, beside }: RowSize, distance: number) {
  const first_step = Math.min(distance, 1)
  const nearest = selected / 2 + beside + closed / 2

  return {
    width: selected + (closed - selected) * first_step,
    away: first_step * nearest + (distance - first_step) * (closed + between)
  }
}

function fitBesidePouch(size: RowSize, space: TableSpace): number {
  const pouch = pouchCorner(space)
  const room_across = pouch.x - POUCH_GAP - space.width / 2
  const room_up = space.height / 2 - pouch.y - POUCH_GAP

  function fitsAt(distance: number, lid: number) {
    const { width, away } = boxOut(size, distance)

    return {
      below: room_up / heightOf(width, BODY.height / 2 + lid),
      beside: room_across / (away + width / 2)
    }
  }

  function tightestFit(lid: number, range: Range): number {
    const tightest = findCrossing((distance) => {
      const { below, beside } = fitsAt(distance, lid)

      return below - beside
    }, range)
    const { below, beside } = fitsAt(tightest, lid)

    return Math.max(below, beside)
  }

  const open_fit = tightestFit(LID_RISE.ajar, { from: 0, to: NEARLY_SETTLED })
  const shut_fit = tightestFit(0, { from: NEARLY_SETTLED, to: 1 })
  const closed_fit = fitsAt(1, 0).below
  const fit = Math.min(closed_fit, open_fit, shut_fit)

  return clamp(fit, SMALLEST_FIT, 1)
}

function heightOf(width: number, drawn_height: number): number {
  return (width / BODY.width) * drawn_height
}
