import { BODY, LID } from '@/game/components/box/size'
import { BOXES_ICON } from '@/game/components/boxes-icon/size'
import { POUCH_GAP, pouchCorner } from '@/game/fixture-places'
import { mockedSize, type MockedSizes } from '@/game/mocked-size'
import type { Placement, TableSpace } from '@/game/stage'

type RestingSpot = Omit<Placement, 'depth'>

const BODY_WIDTH: MockedSizes = {
  mobile: 226.4,
  duo_portrait: 278.8,
  desktop: 291.4,
  duo_closed: 200,
  duo_landscape: 221
}
const ICON_LEFT: MockedSizes = {
  mobile: 19,
  duo_portrait: 75.9,
  desktop: 24,
  duo_closed: 19,
  duo_landscape: 24
}
const ICON_TOP: MockedSizes = {
  mobile: 126,
  duo_portrait: 169.4,
  desktop: 12,
  duo_closed: 126,
  duo_landscape: 12
}
const ICON_WIDTH: MockedSizes = {
  mobile: 48,
  duo_portrait: 60,
  desktop: 60,
  duo_closed: 48,
  duo_landscape: 60
}

const LID_REACH = LID.x + LID.width - (BODY.x + BODY.width / 2)

export function openedBoxSpot(space: TableSpace): RestingSpot {
  const mocked_scale = mockedSize(BODY_WIDTH, space) / BODY.width
  const clear_scale = scaleBesidePouch(space)

  return {
    x: space.width / 2,
    y: space.height / 2,
    tilt: 0,
    scale: Math.min(mocked_scale, clear_scale)
  }
}

export function awaySpot(spot: RestingSpot, { height }: TableSpace): RestingSpot {
  return { ...spot, y: spot.y - height }
}

export function boxesIconPlacement(space: TableSpace): RestingSpot {
  const width = mockedSize(ICON_WIDTH, space)
  const scale = width / BOXES_ICON.width
  const height = BOXES_ICON.height * scale

  return {
    x: mockedSize(ICON_LEFT, space) + width / 2,
    y: mockedSize(ICON_TOP, space) + height / 2,
    tilt: 0,
    scale
  }
}

function scaleBesidePouch(space: TableSpace): number {
  const pouch = pouchCorner(space)
  const room_across = pouch.x - POUCH_GAP - space.width / 2
  const room_up = space.height / 2 - pouch.y - POUCH_GAP

  const lid_scale = room_across / LID_REACH
  const body_beside = room_across / (BODY.width / 2)
  const body_below = room_up / (BODY.height / 2)
  const body_scale = Math.max(body_beside, body_below)

  return Math.min(lid_scale, body_scale)
}
