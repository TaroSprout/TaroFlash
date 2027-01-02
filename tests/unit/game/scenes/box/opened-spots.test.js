import { describe, test, expect } from 'vite-plus/test'
import { awaySpot, boxesIconPlacement, openedBoxSpot } from '@/game/scenes/box/opened-spots'
import { rowSpots } from '@/game/scenes/table/box-spots'

const BODY = { width: 230, height: 445.87 }
const LID_RISE = 328.27

const DUO_CLOSED = { width: 466, height: 678, sidebar: 84 }

const MOCKS = [
  ['desktop', { width: 1440, height: 900, sidebar: 0 }, 291.4, [24, 12, 60]],
  ['the Duo in portrait', { width: 669, height: 951, sidebar: 0 }, 278.8, [75.9, 169.4, 60]],
  ['mobile', { width: 390, height: 844, sidebar: 0 }, 226.4, [19, 126, 48]],
  ['the Duo in landscape', { width: 951, height: 669, sidebar: 0 }, 221, [24, 12, 60]],
  ['the closed Duo', DUO_CLOSED, 200, [19, 126, 48]]
]

const SCREENS = [DUO_CLOSED]

for (let width = 320; width <= 1920; width += 40) {
  for (let height = 320; height <= 1360; height += 40) SCREENS.push({ width, height, sidebar: 0 })
}

function isOffScreen(space) {
  const spots = rowSpots(space)

  return [-2, -1, 1, 2].every((steps) => {
    const spot = spots(steps)
    const { x, y, scale } = awaySpot(spot, space)

    return x === spot.x && y + (BODY.height / 2) * scale <= 0
  })
}

describe('the opened box', () => {
  test.each(MOCKS)('sits with its ornament as mocked, lid past the top, on %s', (...mock) => {
    const [, space, body_width, ornament] = mock
    const { x, y, scale } = openedBoxSpot(space)
    const icon = boxesIconPlacement(space)
    const drawn = [icon.x - 43 * icon.scale, icon.y - 44 * icon.scale, 86 * icon.scale]

    expect([x, y]).toEqual([space.width / 2, space.height / 2])
    expect(scale * BODY.width).toBeCloseTo(body_width)
    expect(y - (BODY.height / 2 + LID_RISE) * scale).toBeLessThan(0)
    drawn.forEach((size, index) => expect(size).toBeCloseTo(ornament[index]))
  })

  test('has every other box off the top, on every screen', () => {
    expect(SCREENS.filter((space) => !isOffScreen(space))).toEqual([])
  })
})
