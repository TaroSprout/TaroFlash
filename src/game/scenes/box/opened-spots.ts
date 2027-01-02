import { BODY } from '@/game/components/box/size'
import { BOXES_ICON } from '@/game/components/boxes-icon/size'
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

export function openedBoxSpot(space: TableSpace): RestingSpot {
  return {
    x: space.width / 2,
    y: space.height / 2,
    tilt: 0,
    scale: mockedSize(BODY_WIDTH, space) / BODY.width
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
