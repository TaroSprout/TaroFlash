import { describe, test, expect } from 'vite-plus/test'
import {
  dividerPlacement,
  handCardPlacement,
  handIconPlacement
} from '@/game/scenes/session/hand-spots'

const DESKTOP = { width: 1440, height: 900, sidebar: 0 }
const DUO_LANDSCAPE = { width: 951, height: 669, sidebar: 0 }
const DUO_PORTRAIT = { width: 669, height: 951, sidebar: 0 }
const DUO_CLOSED = { width: 466, height: 678, sidebar: 84 }
const MOBILE = { width: 390, height: 844, sidebar: 0 }

const HALF_CARD = 153 / 2
const LOADOUT_MIDDLE = 299
const INK_TOP = 9.6
const INK_BOTTOM = 5.6

function fan(count, { space = DESKTOP, is_open = true } = {}) {
  return Array.from({ length: count }, (_, index) =>
    handCardPlacement({ index, count, is_open }, space)
  )
}

describe.each([
  ['desktop', DESKTOP, { middle: 720, spacing: 118, icon_gap: 14 }],
  ['Duo landscape', DUO_LANDSCAPE, { middle: 475.5, spacing: 87, icon_gap: 14 }],
  ['Duo portrait', DUO_PORTRAIT, { middle: 334.5, spacing: 99, icon_gap: 14 }],
  ['closed Duo', DUO_CLOSED, { middle: 191, spacing: 99, icon_gap: 8 }],
  ['mobile', MOBILE, { middle: 195, spacing: 99, icon_gap: 8 }]
])('the hand on %s', (_, space, { middle, spacing, icon_gap }) => {
  test('the icon is 19px from the bottom and its own gap from the right', () => {
    const { x, y } = handIconPlacement(space, { is_shown: true })

    expect(space.width - (x + 79.2 / 2)).toBeCloseTo(icon_gap)
    expect(space.height - (y + 88.44 / 2)).toBeCloseTo(19)
  })

  test('the cards are evenly spaced around the middle', () => {
    expect(fan(3, { space }).map(({ x }) => x)).toEqual([
      middle - spacing,
      middle,
      middle + spacing
    ])
  })

  test('the divider is centred, 26px from the loadout above and the hand below', () => {
    const { x, y } = dividerPlacement(space, { is_open: true })
    const [card] = fan(1, { space })
    const loadout_bottom = space.height - LOADOUT_MIDDLE + HALF_CARD

    expect(x).toBe(middle)
    expect(Math.abs(y - INK_TOP - loadout_bottom - 26)).toBeLessThan(1)
    expect(Math.abs(card.y - HALF_CARD - (y + INK_BOTTOM) - 26)).toBeLessThan(1)
  })

  test('everything is below the screen while closed', () => {
    const closed = { is_open: false }
    const tops = fan(5, { space, ...closed }).map(({ y }) => y - HALF_CARD)

    expect(Math.min(...tops)).toBeGreaterThan(space.height)
    expect(dividerPlacement(space, closed).y - 20).toBeGreaterThan(space.height)
    expect(handIconPlacement(space, { is_shown: false }).y - 45).toBeGreaterThan(space.height)
  })
})

describe('handCardPlacement', () => {
  test('cards lean and drop further from the middle, each over the one before', () => {
    const cards = fan(3)

    expect(cards.map(({ tilt }) => tilt)).toEqual([-1.75, 0, 1.75])
    expect(cards.map(({ depth }) => depth)).toEqual([1, 2, 3])
    expect(cards[0].y - cards[1].y).toBeCloseTo(1.5)
    expect(cards[2].y).toBe(cards[0].y)
  })

  test('an even number of cards sits either side of the middle', () => {
    expect(fan(2).map(({ x, tilt }) => [x, tilt])).toEqual([
      [661, -0.875],
      [779, 0.875]
    ])
  })
})
