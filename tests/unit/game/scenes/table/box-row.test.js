import { describe, test, expect } from 'vite-plus/test'
import { boxLooks } from '@/game/scenes/table/box-row'
import { awaySpot, openedBoxSpot } from '@/game/scenes/box/opened-spots'
import { rowSpots } from '@/game/scenes/table/box-spots'

const SCREENS = [
  ['desktop', { width: 1440, height: 900, sidebar: 0 }],
  ['the Duo in portrait', { width: 669, height: 951, sidebar: 0 }],
  ['mobile', { width: 390, height: 844, sidebar: 0 }],
  ['the Duo in landscape', { width: 951, height: 669, sidebar: 0 }],
  ['the closed Duo', { width: 466, height: 678, sidebar: 84 }]
]
const STOPS = [0, 1, 2]
const SELECTED = 1

function expectSpot(look, spot) {
  for (const key of ['x', 'y', 'tilt', 'scale']) expect(look[key]).toBeCloseTo(spot[key])
}

describe.each(SCREENS)('the row of boxes on %s', (_, space) => {
  const lookAt = boxLooks(space, () => 0)
  const onTable = (stop) => rowSpots(space)(stop - SELECTED)
  const looksAt = (y) => STOPS.map((stop) => lookAt(stop, { x: SELECTED, y }))

  test('rests as the table and the opened box do', () => {
    looksAt(0).forEach((look, stop) => expectSpot(look, onTable(stop)))

    const [before, opened, after] = looksAt(1)
    expectSpot(opened, openedBoxSpot(space))
    expectSpot(before, awaySpot(onTable(0), space))
    expectSpot(after, awaySpot(onTable(2), space))
  })

  test('half-way, the others are half a screen up, and the selected box half-grown in place', () => {
    const [before, selected, after] = looksAt(0.5)
    const grown = (onTable(SELECTED).scale + openedBoxSpot(space).scale) / 2

    expectSpot(selected, { ...onTable(SELECTED), scale: grown })
    expectSpot(before, { ...onTable(0), y: 0 })
    expectSpot(after, { ...onTable(2), y: 0 })
  })

  test('past either end, every box shifts by the same distance', () => {
    for (const [end, past] of [
      [0, -0.1],
      [1, 1.1]
    ]) {
      const by = (end - past) * space.height
      const resting = looksAt(end)

      looksAt(past).forEach((look, stop) => {
        expectSpot(look, { ...resting[stop], y: resting[stop].y + by })
      })
    }
  })
})
