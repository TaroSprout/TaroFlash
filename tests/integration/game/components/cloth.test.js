import { describe, test, expect } from 'vite-plus/test'
import candlelight from '@/game/components/cloth/candlelight.svg?url'
import farCorner from '@/game/components/cloth/far-corner.svg?url'
import pattern from '@/game/components/cloth/pattern.svg?url'
import { Cloth } from '@tests/support/game/components/cloth/cloth'

const SIDES = ['width', 'height', 'left', 'right', 'top', 'bottom']

const LARGE = {
  far_corner: { width: 783, height: 810, left: 0, bottom: 0 },
  candlelight: { width: 1440, height: 1505, right: -34, top: -34 },
  pattern: { width: 1832, height: 1868, left: -196, top: -484 }
}

const SMALL = {
  far_corner: { width: 439, height: 454, left: 0, bottom: 0 },
  candlelight: { width: 807, height: 844, right: -18, top: -19 },
  pattern: { width: 1027, height: 1047, left: -319, top: -102 }
}

const LARGE_DOUBLED = {
  far_corner: { width: 1566, height: 1620, left: 0, bottom: 0 },
  candlelight: { width: 2880, height: 3010, right: -68, top: -68 },
  pattern: { width: 3664, height: 3736, left: -392, top: -968 }
}

function clothOn(width, height) {
  return Cloth.mount({ props: { width, height } })
}

function boxOf({ element }) {
  const set = SIDES.filter((side) => element.style[side] !== '')

  return Object.fromEntries(set.map((side) => [side, parseFloat(element.style[side])]))
}

function boxesOn(width, height) {
  const { far_corner, candlelight, pattern } = clothOn(width, height)

  return {
    far_corner: boxOf(far_corner),
    candlelight: boxOf(candlelight),
    pattern: boxOf(pattern)
  }
}

describe('cloth', () => {
  test('draws the far corner, the candlelight, then the pattern, each with its own art', () => {
    const cloth = clothOn(1440, 900)

    expect(cloth.images.map((image) => image.attributes('src'))).toEqual([
      farCorner,
      candlelight,
      pattern
    ])
    expect(cloth.far_corner.attributes('src')).toBe(farCorner)
    expect(cloth.candlelight.attributes('src')).toBe(candlelight)
    expect(cloth.pattern.attributes('src')).toBe(pattern)
  })

  test.each([
    ['desktop', 1440, 900, LARGE],
    ['Duo landscape', 951, 669, LARGE],
    ['Duo portrait', 669, 951, LARGE],
    ['closed Duo', 466, 678, SMALL],
    ['mobile', 390, 844, SMALL]
  ])('matches the mock on %s', (_, width, height, boxes) => {
    expect(boxesOn(width, height)).toEqual(boxes)
  })

  test('turns large at 600 wide', () => {
    expect(boxesOn(599, 900)).toEqual(SMALL)
    expect(boxesOn(600, 900)).toEqual(LARGE)
  })

  test.each([
    ['wide', 2880, 900],
    ['tall', 1440, 2768]
  ])('grows whole, offsets included, on a screen too %s for it', (_, width, height) => {
    expect(boxesOn(width, height)).toEqual(LARGE_DOUBLED)
  })

  test('still has pattern at the bottom edge of a tall phone', () => {
    const { top, height } = boxesOn(440, 956).pattern

    expect(top + height).toBeCloseTo(956)
  })
})
