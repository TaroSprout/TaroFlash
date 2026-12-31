import { BOX_LOOKS, LID_TRAVEL } from '@/game/components/box/looks'
import { POUCH_GAP, pouchCorner } from '@/game/fixture-places'
import type { Placement, Spot, TableSpace } from '@/game/stage'
import { clamp } from '@/utils/clamp'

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
const STUDY_FROM_BOTTOM = 60.5

export function rowSpots(space: TableSpace): (steps: number) => Omit<Placement, 'depth'> {
  const size = mockedSize(space)
  const fit = fitBesidePouch(size, space)
  const middle = { x: space.width / 2, y: space.height / 2, tilt: 0 }

  return (steps) => {
    const scale = ((steps === 0 ? size.selected : size.closed) / BODY.width) * fit

    if (steps === 0) return { ...middle, scale }

    const nearest = size.selected / 2 + size.beside + size.closed / 2
    const away = nearest + (Math.abs(steps) - 1) * (size.closed + size.between)

    return { ...middle, x: middle.x + Math.sign(steps) * away * fit, scale }
  }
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

function fitBesidePouch({ selected, closed }: RowSize, space: TableSpace): number {
  const pouch = pouchCorner(space)
  const room_across = pouch.x - POUCH_GAP - space.width / 2
  const room_up = space.height / 2 - pouch.y - POUCH_GAP

  const closed_fit = room_up / heightOf(closed, BODY.height / 2)
  const selected_below = room_up / heightOf(selected, BODY.height / 2 + LID_TRAVEL)
  const selected_beside = room_across / (selected / 2)
  const selected_fit = Math.max(selected_below, selected_beside)
  const fit = Math.min(closed_fit, selected_fit)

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
