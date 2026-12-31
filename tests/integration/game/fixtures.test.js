import { describe, test, expect } from 'vite-plus/test'
import { GameFixtures } from '@tests/support/game/fixtures/fixtures'

const PHONE = { width: 390, height: 844, sidebar: 0, cutout: 0 }
const DUO_CLOSED = { width: 466, height: 678, sidebar: 84, cutout: 0 }

const COUNTS = { beads: 1234, fortune: 12 }

function fixturesWith(props) {
  const defaults = { space: PHONE, has_pouch: true, counts: null }

  return GameFixtures.mount({ props: { ...defaults, ...props } })
}

describe('the pouch', () => {
  test('is left out when the user has none with them', () => {
    const fixtures = fixturesWith({ has_pouch: false })

    expect(fixtures.exists).toBe(true)
    expect(fixtures.pouch.exists).toBe(false)
  })

  test.each([
    ['in the top right corner', PHONE, '-28px'],
    ['lower down beside a sidebar', DUO_CLOSED, '58px']
  ])('sits %s', (_, space, top) => {
    const fixtures = fixturesWith({ space })
    const { style } = fixtures.pouch_place.element

    expect(fixtures.pouch.exists).toBe(true)
    expect(style.right).toBe('-65px')
    expect(style.top).toBe(top)
  })
})

describe('the counts', () => {
  test('are left out while the scene offers none', () => {
    const fixtures = fixturesWith()

    expect(fixtures.exists).toBe(true)
    expect(fixtures.counts).toEqual([])
  })

  test('are the beads, then the Fortune', () => {
    const fixtures = fixturesWith({ counts: COUNTS })

    expect(fixtures.counts.map((count) => count.text())).toEqual(['1,234', '12'])
  })

  test.each([
    ['on a phone', PHONE, ['142px', '176px']],
    ['lower down beside a sidebar', DUO_CLOSED, ['228px', '262px']]
  ])('sit under the pouch %s', (_, space, tops) => {
    const fixtures = fixturesWith({ space, counts: COUNTS })
    const styles = fixtures.count_places.map(({ element }) => element.style)

    expect(styles.map(({ right }) => right)).toEqual(['10px', '10px'])
    expect(styles.map(({ top }) => top)).toEqual(tops)
  })
})
