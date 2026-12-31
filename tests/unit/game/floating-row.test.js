import { describe, test, expect } from 'vite-plus/test'
import { LARGE_CARD } from '@/game/components/card-size'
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
    placement: { x: x + side * 334, y, tilt: side * 2.5, scale: 1, depth: side + 1 }
  }))
}

function float(row, space, { is_selected = true, counts = COUNTS } = {}) {
  return floatRow(row, { space, card: LARGE_CARD, counts, is_selected })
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

  test('returns the same row while nothing is selected', () => {
    const row = spreadOn(DUO_CLOSED)

    expect(float(row, DUO_CLOSED, { is_selected: false })).toBe(row)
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
    ['floats', 'over the digits of a long count', COUNTS],
    ['rests', 'where a short count ends before it', { beads: 1, fortune: 12 }],
    ['rests', 'where no count is showing', null]
  ])('%s %s, clear of the pouch', (outcome, _, counts) => {
    const placement = { x: 143, y: 142, tilt: 0, scale: 1, depth: 0 }
    const row = [{ id: 'card', component: {}, placement }]

    expect(float(row, MOBILE, { counts }) === row).toBe(outcome === 'rests')
  })
})
