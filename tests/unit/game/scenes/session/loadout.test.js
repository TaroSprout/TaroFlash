import { describe, test, expect } from 'vite-plus/test'
import { shallowRef } from 'vue'
import { useLoadout } from '@/game/scenes/session/loadout'

const DESKTOP = { width: 1440, height: 900, sidebar: 0 }
const DUO_LANDSCAPE = { width: 951, height: 669, sidebar: 0 }
const DUO_PORTRAIT = { width: 669, height: 951, sidebar: 0 }
const DUO_CLOSED = { width: 466, height: 678, sidebar: 84 }
const MOBILE = { width: 390, height: 844, sidebar: 0 }

const SIDEBAR_START = 382
const HAND_ICON_START = 302.8

const THREE = ['the_fool', 'old_willow', 'lotus']

function lay({ keys = THREE, phase = 'studying', space = DESKTOP, opened = 0 } = {}) {
  const loadout = keys.map((key, index) => ({ id: index + 1, key, level: 1 }))

  const session = shallowRef({ phase, round: { loadout } })
  const hand = { rideOf: (look) => ({ look }) }
  const { arrangement } = useLoadout({ session, space: shallowRef(space), hand })

  return arrangement.value.map(({ ride, depth, placement, ...card }) => ({
    ...card,
    placement: placement ?? { ...ride.look({ x: 0, y: opened }), depth }
  }))
}

function placed(options, key) {
  return lay(options).map(({ placement }) => placement[key])
}

function rightEdge({ x, tilt }) {
  const angle = (Math.abs(tilt) * Math.PI) / 180

  return x + (134 * Math.cos(angle) + 153 * Math.sin(angle)) / 2
}

describe('useLoadout', () => {
  test.each([
    ['desktop', DESKTOP, [567, 720, 873]],
    ['Duo landscape', DUO_LANDSCAPE, [321.5, 475.5, 629.5]],
    ['Duo portrait', DUO_PORTRAIT, [180.5, 334.5, 488.5]],
    ['closed Duo', DUO_CLOSED, [73, 191, 309]],
    ['mobile', MOBILE, [76, 156, 234]]
  ])('three cards sit within 3px of the mock on %s', (_, space, middles) => {
    const xs = placed({ space }, 'x')

    expect(xs).toHaveLength(3)
    xs.forEach((x, slot) => expect(Math.abs(x - middles[slot])).toBeLessThanOrEqual(3))
  })

  test.each([
    ['sidebar', DUO_CLOSED, SIDEBAR_START],
    ['hand icon', MOBILE, HAND_ICON_START]
  ])('a full row stays clear of the %s, tilt included', (_, space, start) => {
    for (const keys of [THREE, [...THREE, 'the_ram'], [...THREE, 'the_ram', 'lotus']]) {
      const last = lay({ keys, space }).at(-1)

      expect(rightEdge(last.placement)).toBeLessThan(start)
    }
  })

  test('one card is centred', () => {
    expect(placed({ keys: ['lotus'] }, 'x')).toEqual([720])
    expect(placed({ keys: ['lotus'], space: MOBILE }, 'x')).toEqual([195])
  })

  test('cards keep their slot order, each over the one before', () => {
    const cards = lay()

    expect(cards.map(({ props }) => props.power_up)).toEqual(THREE)
    expect(cards.map(({ placement }) => placement.depth)).toEqual([1, 2, 3])
  })

  test('each slot has its own tilt, and a fourth card reuses the first', () => {
    expect(placed({ keys: [...THREE, 'the_ram'] }, 'tilt')).toEqual([-2, 1.4, -0.9, -2])
  })

  test('two copies of one power-up are two cards', () => {
    const [first, second] = lay({ keys: ['the_fool', 'the_fool'] })

    expect(first.props).toEqual(second.props)
    expect(first.id).not.toBe(second.id)
  })

  test.each(['dealt', 'studying'])('cards are tucked into the bottom edge while %s', (phase) => {
    expect(placed({ phase }, 'y')).toEqual([872, 870, 872])
  })

  test.each(['ended', 'left'])('cards are below the screen once %s', (phase) => {
    expect(placed({ phase }, 'y')).toEqual([1053, 1053, 1053])
  })

  test.each([
    ['half-way open', 0.5, [736.5, 734.5, 736.5]],
    ['open', 1, [601, 599, 601]],
    ['past open', 1.1, [573.9, 571.9, 573.9]]
  ])('cards rise with the hand, and go nowhere else, when it is %s', (_, opened, ys) => {
    const options = { phase: 'dealt', opened }

    expect(placed(options, 'y')).toEqual(ys)
    expect(placed(options, 'x')).toEqual(placed({}, 'x'))
  })

  test('an empty loadout puts nothing on the table', () => {
    expect(lay({ keys: [] })).toEqual([])
  })
})
