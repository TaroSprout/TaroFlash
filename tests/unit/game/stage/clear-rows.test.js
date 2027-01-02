import { describe, expect, test } from 'vite-plus/test'
import { NO_OBSTACLE } from '@/game/stage'
import { clearRows } from '@/game/stage/clear-rows'
import { objectAt } from '@tests/support/game/stage/labelled-object'
import { clearsCorner, reachOf } from '@tests/support/game/stage/reach'

const CORNER = { left: 260, bottom: 150 }
const STOPS = [0, 1, 2]
const PARTS = reachOf(100, 400)

function rowOf() {
  return {
    x: { lastStop: () => 2 },
    lookAt: (stop, { x }) => ({ x: 200 + 120 * (stop - x), y: 300 - stop, tilt: 5, scale: 1 }),
    reachAt: () => PARTS
  }
}

function rowsPast(corner) {
  return clearRows({ now: () => ({ ...corner, slid: 0 }) })
}

describe('clearRows', () => {
  test('gives the same cleared row for the same row, and another for another', () => {
    const rows = rowsPast(CORNER)
    const row = rowOf()
    const cleared = rows.clear(row)

    expect(rows.clear(row)).toBe(cleared)
    expect(rows.clear(rowOf())).not.toBe(cleared)
  })

  test('puts everything that rides on the cleared row, and leaves the rest alone', () => {
    const rows = rowsPast(CORNER)
    const row = rowOf()
    const riding = STOPS.map((stop) => ({ id: `box-${stop}`, depth: stop, ride: { row, stop } }))
    const resting = objectAt('icon')

    const [icon, ...boxes] = rows.clearAll([resting, ...riding])

    expect(icon).toBe(resting)
    boxes.forEach((box, stop) => {
      expect(box).toEqual({ ...riding[stop], ride: { row: rows.clear(row), stop } })
      expect(box.ride.row).toBe(rows.clear(row))
    })
  })

  test('shrinks each one and its distance from the middle, never its height or tilt', () => {
    const row = rowOf()
    const cleared = rowsPast(CORNER).clear(row)
    const shrink = cleared.lookAt(1, { x: 1, y: 0 }).scale
    expect(shrink).toBeLessThan(1)

    for (const stop of STOPS) {
      const look = row.lookAt(stop, { x: 1, y: 0 })
      const clear = cleared.lookAt(stop, { x: 1, y: 0 })

      expect([clear.y, clear.tilt]).toEqual([look.y, look.tilt])
      expect(clear.scale).toBeCloseTo(look.scale * shrink)
      expect(clear.x - 200).toBeCloseTo((look.x - 200) * shrink)
    }
  })

  test('keeps every one clear of the corner wherever the row is', () => {
    const row = rowOf()
    const { lookAt } = rowsPast(CORNER).clear(row)
    const blocked = (look) => !clearsCorner(CORNER, look, PARTS)
    const everywhere = Array.from({ length: 61 }, (_, index) => index / 20 - 0.5)
    const looksAt = (x, look) => STOPS.map((stop) => look(stop, { x, y: 0 }))

    expect(everywhere.flatMap((x) => looksAt(x, row.lookAt)).some(blocked)).toBe(true)
    expect(everywhere.flatMap((x) => looksAt(x, lookAt)).filter(blocked)).toEqual([])
  })

  test('with no obstacle, looks exactly as the scene’s own row', () => {
    const row = rowOf()
    const { lookAt } = rowsPast(NO_OBSTACLE).clear(row)

    for (const stop of STOPS) {
      expect(lookAt(stop, { x: 1, y: 0 })).toEqual(row.lookAt(stop, { x: 1, y: 0 }))
    }
  })
})
