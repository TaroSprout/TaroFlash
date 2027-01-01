import { describe, test, expect } from 'vite-plus/test'
import { LARGE_CARD } from '@/game/components/card-size'
import { fixtureBoxes } from '@/game/fixture-places'
import { floatRow } from '@/game/floating-row'
import { centreSpot } from '@/game/stage'

const DUO_CLOSED = { width: 466, height: 678, sidebar: 84, cutout: 0 }
const MOBILE = { width: 390, height: 844, sidebar: 0, cutout: 0 }
const COUNTS = { beads: 1234, fortune: 12 }

function spreadOn(space) {
  const { x, y } = centreSpot(space, { has_loadout: false })

  return [-1, 0, 1].map((side) => ({
    id: `card-${side}`,
    component: {},
    props: { side },
    spread_card: LARGE_CARD,
    placement: { x: x + side * 334, y, tilt: side * 2.5, scale: 1, depth: side + 1 }
  }))
}

function float(arrangement, space, { has_pouch = true, counts = COUNTS, slid_down = 0 } = {}) {
  const boxes = fixtureBoxes(space, { has_pouch, counts, slid_down })

  return floatRow(arrangement, boxes)
}

describe('floatRow', () => {
  test('marks every object and its card, and changes nothing else', () => {
    const row = spreadOn(DUO_CLOSED)
    const marked = row.map((object) => ({
      ...object,
      is_floating: true,
      props: { ...object.props, is_floating: true }
    }))

    expect(float(row, DUO_CLOSED)).toEqual(marked)
  })

  test('returns the same arrangement when nothing is marked, even over the pouch', () => {
    const row = spreadOn(DUO_CLOSED).map((object) => ({ ...object, spread_card: undefined }))

    expect(float(row, DUO_CLOSED)).toBe(row)
  })

  test('leaves an unmarked object beside a floating row as it was', () => {
    const row = spreadOn(DUO_CLOSED)
    const [{ placement }] = row
    const unmarked = { id: 'unmarked', component: {}, props: {}, placement }

    const [first, ...floated] = float([unmarked, ...row], DUO_CLOSED)

    expect(first).toBe(unmarked)
    expect(floated.every(({ is_floating }) => is_floating)).toBe(true)
  })

  test('rests where neither the pouch nor a count is showing', () => {
    const row = spreadOn(DUO_CLOSED)

    expect(float(row, DUO_CLOSED, { has_pouch: false, counts: null })).toBe(row)
  })

  test.each([
    ['floats', 'the closed Duo', DUO_CLOSED],
    ['floats', 'Duo landscape', { width: 951, height: 669, sidebar: 0, cutout: 0 }],
    ['rests', 'Duo portrait', { width: 669, height: 951, sidebar: 0, cutout: 0 }],
    ['rests', 'mobile', MOBILE],
    ['rests', 'desktop', { width: 1440, height: 900, sidebar: 0, cutout: 0 }]
  ])('%s on %s', (outcome, _, space) => {
    const row = spreadOn(space)

    expect(float(row, space) === row).toBe(outcome === 'rests')
  })

  test.each([
    ['floats', 'over the digits of a long count', { counts: COUNTS }],
    ['floats', 'over a long count with no pouch', { counts: COUNTS, has_pouch: false }],
    ['rests', 'where a short count ends before it', { counts: { beads: 1, fortune: 12 } }],
    ['rests', 'where no count is showing', { counts: null }]
  ])('%s %s, clear of the pouch', (outcome, _, fixtures) => {
    const placement = { x: 143, y: 142, tilt: 0, scale: 1, depth: 0 }
    const row = [{ id: 'card', component: {}, placement, spread_card: LARGE_CARD }]

    expect(float(row, MOBILE, fixtures) === row).toBe(outcome === 'rests')
  })

  test.each([
    ['floats', 'the pouch has slid to it', 480, 182],
    ['rests', 'the pouch has not slid', 480, 0],
    ['floats', 'the pouch is where it rests', 130, 0],
    ['rests', 'the pouch has slid away', 130, 400]
  ])('%s when %s', (outcome, _, y, slid_down) => {
    const placement = { x: 440, y, tilt: 0, scale: 0.5, depth: 0 }
    const row = [{ id: 'card', component: {}, placement, spread_card: LARGE_CARD }]

    expect(float(row, DUO_CLOSED, { slid_down }) === row).toBe(outcome === 'rests')
  })
})
