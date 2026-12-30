import { describe, test, expect } from 'vite-plus/test'
import { centreSpot, footSpot } from '@/game/stage'

const PHONE = { width: 390, height: 844, sidebar: 0 }
const DUO_CLOSED = { width: 466, height: 678, sidebar: 84 }

describe('centreSpot', () => {
  test('sits in the middle of the full screen while the loadout is off the table', () => {
    expect(centreSpot(PHONE, { has_loadout: false })).toEqual({ x: 195, y: 422 })
  })

  test('rises to the middle of the space above the loadout while it is on the table', () => {
    expect(centreSpot(PHONE, { has_loadout: true })).toEqual({ x: 195, y: 368.5 })
  })

  test('is centred beside the sidebar on the closed Duo', () => {
    expect(centreSpot(DUO_CLOSED, { has_loadout: false })).toEqual({ x: 191, y: 339 })
  })
})

describe('footSpot', () => {
  test.each([
    ['in the middle of a phone', PHONE, { x: 195, y: 780 }],
    ['beside the sidebar on the closed Duo', DUO_CLOSED, { x: 191, y: 614 }]
  ])('sits near the bottom, %s', (_, space, spot) => {
    expect(footSpot(space)).toEqual(spot)
  })
})
