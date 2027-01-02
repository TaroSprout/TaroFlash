import { describe, test, expect, vi } from 'vite-plus/test'
import { effectScope, shallowRef } from 'vue'
import { boxLooks, useBoxRow } from '@/game/scenes/table/box-row'
import { awaySpot, openedBoxSpot } from '@/game/scenes/box/opened-spots'
import { rowSpots } from '@/game/scenes/table/box-spots'
import { motionStoreStub } from '@tests/fixtures/motion'

vi.mock('@/stores/motion', () => ({
  useMotionStore: () => motionStoreStub({ prefers_reduced_motion: false })
}))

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

describe('the row handed to the stage', () => {
  const [[, desktop]] = SCREENS
  const BODY = { left: -115, right: 115, top: -222.935, bottom: 222.935 }
  const LID = { left: -106.29, right: 106.38, height: 361.98, rise: 328.27 }

  function openRow() {
    const scope = effectScope()
    const ids = () => ['spanish', 'french', 'biology']
    const options = { ids, space: shallowRef(desktop), opens_at: { at: 'table' } }
    const { row } = scope.run(() => useBoxRow(options))
    scope.stop()

    return row.value
  }

  function expectReach([body, lid], raised) {
    const top = BODY.top - LID.rise * raised
    const expected = { left: LID.left, right: LID.right, top, bottom: top + LID.height }

    for (const side of ['left', 'right', 'top', 'bottom']) {
      expect(body[side]).toBeCloseTo(BODY[side])
      expect(lid[side]).toBeCloseTo(expected[side])
    }
  }

  test('is locked sideways at the opened box only, whichever is showing', () => {
    const { isLocked } = openRow()

    expect([0, 1].map((down) => isLocked('x', down))).toEqual([false, true])
    expect([0, 1].map((down) => isLocked('y', down))).toEqual([false, false])
  })

  test('on the table, reaches no further than the body, near the centre or not', () => {
    const { reachAt } = openRow()

    for (const x of [0, 0.5, 1]) expectReach(reachAt(1, { x, y: 0 }), 0)
  })

  test('opened, reaches up by the raised lid, on the selected box alone', () => {
    const { reachAt } = openRow()

    expectReach(reachAt(1, { x: 1, y: 1 }), 1)
    expectReach(reachAt(0, { x: 1, y: 1 }), 0)
    expectReach(reachAt(2, { x: 1, y: 1 }), 0)
  })

  test('raises the lid’s reach evenly as it opens, and no further past the end', () => {
    const { reachAt } = openRow()

    expectReach(reachAt(1, { x: 1, y: 0.5 }), 0.5)
    expectReach(reachAt(1, { x: 1, y: 1.1 }), 1)
    expectReach(reachAt(1, { x: 1, y: -0.1 }), 0)
  })
})
