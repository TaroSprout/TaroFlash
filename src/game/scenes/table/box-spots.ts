import { BOX_LOOKS, LID_TRAVEL } from '@/game/components/box/looks'
import { POUCH_GAP, pouchCorner } from '@/game/fixture-places'
import type { Placement, Spot, TableSpace } from '@/game/stage'
import { clamp } from '@/utils/clamp'
import { findCrossing, type Range } from '@/utils/find-crossing'

type RowSize = { selected: number; closed: number; between: number; beside: number }

const MOBILE: RowSize = { selected: 180, closed: 126, between: 16, beside: 26 }
const DUO_PORTRAIT: RowSize = { selected: 210, closed: 148, between: 16, beside: 30 }
const DESKTOP: RowSize = { selected: 230, closed: 168, between: 24, beside: 40 }
const DUO_CLOSED: RowSize = { selected: 138.4, closed: 104.3, between: 12.8, beside: 21.6 }
const DUO_LANDSCAPE: RowSize = { selected: 162, closed: 120, between: 16, beside: 28 }

const MOBILE_WIDTH = 390
const DUO_PORTRAIT_WIDTH = 669
const DESKTOP_WIDTH = 1440
const DUO_CLOSED_WIDTH = 466
const DUO_LANDSCAPE_WIDTH = 951

const SHORT_HEIGHT = 678
const TALL_HEIGHT = 844

const BODY = BOX_LOOKS.selected.wood
const SMALLEST_FIT = 0.25
const NEARLY_SETTLED = 0.1
const STUDY_FROM_BOTTOM = 60.5

export function rowSpots(space: TableSpace): (steps: number) => Omit<Placement, 'depth'> {
  const size = mockedSize(space)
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

function mockedSize({ width, height }: TableSpace): RowSize {
  const to_landscape = progressOf(width, DUO_CLOSED_WIDTH, DUO_LANDSCAPE_WIDTH)
  const to_portrait = progressOf(width, MOBILE_WIDTH, DUO_PORTRAIT_WIDTH)
  const to_desktop = progressOf(width, DUO_PORTRAIT_WIDTH, DESKTOP_WIDTH)
  const to_tall = progressOf(height, SHORT_HEIGHT, TALL_HEIGHT)

  const short = blend(DUO_CLOSED, DUO_LANDSCAPE, to_landscape)
  const upright = blend(MOBILE, DUO_PORTRAIT, to_portrait)
  const tall = blend(upright, DESKTOP, to_desktop)

  return blend(short, tall, to_tall)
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

  const open_fit = tightestFit(LID_TRAVEL, { from: 0, to: NEARLY_SETTLED })
  const shut_fit = tightestFit(0, { from: NEARLY_SETTLED, to: 1 })
  const closed_fit = fitsAt(1, 0).below
  const fit = Math.min(closed_fit, open_fit, shut_fit)

  return clamp(fit, SMALLEST_FIT, 1)
}

function heightOf(width: number, drawn_height: number): number {
  return (width / BODY.width) * drawn_height
}

function progressOf(value: number, start: number, end: number): number {
  return clamp((value - start) / (end - start), 0, 1)
}

function blend(from: RowSize, to: RowSize, progress: number): RowSize {
  const mix = (key: keyof RowSize) => from[key] + (to[key] - from[key]) * progress

  return {
    selected: mix('selected'),
    closed: mix('closed'),
    between: mix('between'),
    beside: mix('beside')
  }
}
