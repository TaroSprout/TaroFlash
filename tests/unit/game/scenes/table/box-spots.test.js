import { describe, test, expect } from 'vite-plus/test'
import { isNearlySettled, rowSpots, studySpot } from '@/game/scenes/table/box-spots'

const BODY = { width: 230, height: 445.87 }
const LID_RISE = 79.78
const POUCH_GAP = 8

const DUO_CLOSED = { width: 466, height: 678, sidebar: 84 }

const MOCKS = [
  ['desktop', { width: 1440, height: 900, sidebar: 0 }, [230, 168, 24, 40]],
  ['the Duo in portrait', { width: 669, height: 951, sidebar: 0 }, [210, 148, 16, 30]],
  ['mobile', { width: 390, height: 844, sidebar: 0 }, [180, 126, 16, 26]],
  ['the Duo in landscape', { width: 951, height: 669, sidebar: 0 }, [162, 120, 16, 28]],
  ['the closed Duo', DUO_CLOSED, [138.4, 104.3, 12.8, 21.6]]
]

function drawnBox(spots, steps) {
  const { x, y, scale } = spots(steps)
  const half = { width: (BODY.width * scale) / 2, height: (BODY.height * scale) / 2 }
  const lid = isNearlySettled(steps) ? LID_RISE * scale : 0

  return {
    left: x - half.width,
    right: x + half.width,
    top: y - half.height - lid,
    bottom: y + half.height
  }
}

function clearsPouch(space, spots, steps) {
  const { right, top } = drawnBox(spots, steps)
  const pouch = { left: space.width - 81, bottom: space.sidebar > 0 ? 209 : 123 }
  const clear = POUCH_GAP - 0.001

  return pouch.left - right >= clear || top - pouch.bottom >= clear
}

describe('rowSpots', () => {
  test.each(MOCKS)('matches the mocked sizes and gaps on %s', (_, space, mocked) => {
    const spots = rowSpots(space)
    const [selected, next, last] = [0, 1, 2].map((steps) => drawnBox(spots, steps))
    const drawn = [
      selected.right - selected.left,
      next.right - next.left,
      last.left - next.right,
      next.left - selected.right
    ]

    drawn.forEach((size, index) => expect(size).toBeCloseTo(mocked[index]))
  })

  test.each(MOCKS)('centres every box by its body on the full screen on %s', (_, space) => {
    const spots = rowSpots(space)

    for (const steps of [-1, 0, 1]) expect(spots(steps).y).toBe(space.height / 2)

    expect(spots(0).x).toBe(space.width / 2)
    expect(spots(-2).x + spots(2).x).toBeCloseTo(space.width)
  })

  test('sizes never jump as the screen changes by a pixel', () => {
    const scalesAt = (size) =>
      [0, 1].map((steps) => rowSpots({ width: size, height: size * 0.8, sidebar: 0 })(steps).scale)

    for (let size = 400; size < 1500; size += 1) {
      const before = scalesAt(size)
      scalesAt(size + 1).forEach((scale, index) =>
        expect(Math.abs(scale - before[index])).toBeLessThan(0.01)
      )
    }
  })

  test('half a step out, a box is half-way between both sizes, and the gap between both gaps', () => {
    const spots = rowSpots(MOCKS[0][1])
    const [left, right, next] = [-0.5, 0.5, 1.5].map((steps) => drawnBox(spots, steps))

    expect(right.right - right.left).toBeCloseTo((230 + 168) / 2)
    expect(right.left - left.right).toBeCloseTo(40)
    expect(next.left - right.right).toBeCloseTo((40 + 24) / 2)
  })

  test('keeps every box 8px from the pouch wherever the row is', () => {
    const everywhere = Array.from({ length: 101 }, (_, index) => index / 20 - 2)
    const screens = [DUO_CLOSED]

    for (let width = 320; width <= 1920; width += 40) {
      for (let height = 320; height <= 1360; height += 40)
        screens.push({ width, height, sidebar: 0 })
    }

    const too_close = screens.filter((space) => {
      const spots = rowSpots(space)

      return everywhere.some((steps) => !clearsPouch(space, spots, steps))
    })

    expect(too_close).toEqual([])
  })
})

describe('isNearlySettled', () => {
  test.each([
    [0, true],
    [-0.1, true],
    [0.11, false],
    [1, false]
  ])('%f of a step from the centre is %s', (steps, nearly) => {
    expect(isNearlySettled(steps)).toBe(nearly)
  })
})

describe('studySpot', () => {
  test('sits in the middle of the full width, near the bottom, on the closed Duo', () => {
    expect(studySpot(DUO_CLOSED)).toEqual({ x: 233, y: 617.5 })
  })
})
