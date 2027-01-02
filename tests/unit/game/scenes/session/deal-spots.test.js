import { describe, test, expect } from 'vite-plus/test'
import { pouchObstacle } from '@/game/fixture-places'
import { LARGE_CARD } from '@/game/components/card-size'
import { overlaps } from '@/game/overlap'
import { aboveTable, dealtLook, playSpot } from '@/game/scenes/session/deal-spots'

const SLOTTED = { has_loadout: true }
const DESKTOP = { width: 1440, height: 900, sidebar: 0 }
const DUO_LANDSCAPE = { width: 951, height: 669, sidebar: 0 }
const DUO_PORTRAIT = { width: 669, height: 951, sidebar: 0 }
const DUO_CLOSED = { width: 466, height: 678, sidebar: 84 }
const MOBILE = { width: 390, height: 844, sidebar: 0 }
const SHORT_LANDSCAPE = { width: 568, height: 320, sidebar: 0 }

describe('the dealt animal', () => {
  test.each([
    ['desktop', DESKTOP, { x: 720, resting: 396.5, raised: 372.5, play: 636.5, scale: 1 }],
    ['Duo landscape', DUO_LANDSCAPE, { x: 475.5, resting: 281, raised: 257, play: 521, scale: 1 }],
    ['Duo portrait', DUO_PORTRAIT, { x: 334.5, resting: 422, raised: 398, play: 662, scale: 1 }],
    ['closed Duo', DUO_CLOSED, { x: 191, resting: 285.5, raised: 261.5, play: 525.5, scale: 0.85 }],
    ['mobile', MOBILE, { x: 195, resting: 368.5, raised: 344.5, play: 608.5, scale: 0.85 }]
  ])('rests, rises and has Play below it as mocked on %s', (_, space, { x, scale, ...y }) => {
    const lookAt = dealtLook(space, SLOTTED)
    const resting = lookAt({ x: 0, y: 0 })
    const raised = lookAt({ x: 1, y: 0 })
    const above_hand = lookAt({ x: 1, y: 1 })
    const aside = space === MOBILE ? 59 : 0

    expect(resting).toEqual({ x, y: y.resting, tilt: 2.5, scale })
    expect(raised).toEqual({ x, y: y.raised, tilt: 0, scale })
    expect(above_hand).toEqual({ x: x - aside, y: y.resting - 271, tilt: 2.5, scale })
    expect(playSpot(space, SLOTTED)).toEqual({ x, y: y.play })
  })

  test('starts out of sight, straight above where it rests', () => {
    const above = aboveTable(MOBILE, SLOTTED)

    expect(above).toEqual({ x: 195, y: -359, tilt: 2.5, scale: 0.85 })
  })
})

describe('the dealt animal as the hand opens', () => {
  test.each([
    [0.5, 135.5, 123.5],
    [1.1, 298.1, 274.1]
  ])('at %d of the way it has moved with the hand, selected or not', (y, resting, selected) => {
    const lookAt = dealtLook(DESKTOP, SLOTTED)
    const moved = [0, 1].map((x) => lookAt({ x, y: 0 }).y - lookAt({ x, y }).y)

    expect(moved).toEqual([expect.closeTo(resting), expect.closeTo(selected)])
  })

  test.each([
    ['mobile', MOBILE, 0],
    ['a smaller phone', { width: 375, height: 812, sidebar: 0 }, 0],
    ['the closed Duo', DUO_CLOSED, 0],
    ['the closed Duo, pouch slid down', DUO_CLOSED, 100]
  ])('it stays 8px clear of the pouch all the way on %s', (_, space, down) => {
    const { left, bottom } = pouchObstacle(space, { down, seconds: 0 })
    const pouch = { left, right: space.width, top: -1000, bottom: bottom + down }

    const lookAt = dealtLook(space, SLOTTED)

    for (let y = 0; y <= 1; y += 0.005) {
      for (const x of [0, 1]) expect(overlaps(lookAt({ x, y }), LARGE_CARD, pouch)).toBe(false)
    }
  })
})

describe('the open hand on a screen too short for its full rise', () => {
  test('leaves a strip of the animal on screen to tap', () => {
    const { y, scale } = dealtLook(SHORT_LANDSCAPE, SLOTTED)({ x: 0, y: 1 })

    expect(y + (359 * scale) / 2).toBeCloseTo(44)
  })
})

describe('playSpot', () => {
  test('stops at the foot of a screen too short for its place below the card', () => {
    expect(playSpot(SHORT_LANDSCAPE, SLOTTED)).toEqual({ x: 284, y: 256 })
  })
})
