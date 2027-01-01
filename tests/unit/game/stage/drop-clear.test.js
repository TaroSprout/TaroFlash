import { describe, expect, test } from 'vite-plus/test'
import { dropClear } from '@/game/stage/drop-clear'

const SIZE = { width: 100, height: 200 }
const OBSTACLE = { left: 260, bottom: 150 }
const STOPS = [0, 1, 2, 3]

function lookAt(stop, { x }) {
  return { x: 200 + 120 * (stop - x), y: 300, tilt: 0, scale: 1 }
}

function rowOf({ look = lookAt, stops = STOPS } = {}) {
  const row = { x: { lastStop: () => stops.length - 1 }, lookAt: look }

  return stops.map((stop) => ({ ...SIZE, ride: { row, stop } }))
}

function dropsAt(x, slid, riders = rowOf()) {
  const obstacle = { ...OBSTACLE, slid }

  return riders.map((rider) => dropClear({ rider, riders, at: { x, y: 0 }, obstacle }))
}

describe('dropClear', () => {
  test('moves nothing while the obstacle is at rest, even what is already under it', () => {
    const high = (stop, at) => ({ ...lookAt(stop, at), y: 120 })

    expect(dropsAt(1, 0, rowOf({ look: high }))).toEqual([0, 0, 0, 0])
  })

  test('moves nothing that the slid obstacle still clears', () => {
    expect(dropsAt(1, 50)).toEqual([0, 0, 0, 0])
  })

  test('moves every unselected one by the same amount, on both sides, and not the selected one', () => {
    expect(dropsAt(1, 90)).toEqual([40, 0, 40, 40])
  })

  test('moves the selected one alone when only it is in the way', () => {
    const wide = (stop, at) => {
      const look = lookAt(stop, at)

      return stop === at.x ? { ...look, x: 240 } : { ...look, x: 0 }
    }

    expect(dropsAt(1, 90, rowOf({ look: wide }))).toEqual([0, 40, 0, 0])
  })

  test('takes each one between its two places with the row, never jumping', () => {
    expect(dropsAt(1.25, 90)).toEqual([40, 10, 30, 40])
  })

  test.each([-0.3, 3.3])('keeps the nearest end’s places when pulled past it, at %f', (x) => {
    const end = Math.min(Math.max(x, 0), 3)

    expect(dropsAt(x, 90)).toEqual(dropsAt(end, 90))
  })

  test('moves nothing when none beside the obstacle is left on the row', () => {
    expect(dropsAt(3, 90)).toEqual([0, 0, 0, 0])
  })

  test('takes no notice of another row', () => {
    const [alone] = rowOf({ stops: [0] })
    const obstacle = { ...OBSTACLE, slid: 90 }
    const riders = [alone, ...rowOf()]

    expect(dropClear({ rider: alone, riders, at: { x: 0, y: 0 }, obstacle })).toBe(0)
  })

  test('moves one already partly under the resting obstacle no further than the slide', () => {
    const high = (stop, at) => ({ ...lookAt(stop, at), y: -500 })

    expect(dropsAt(1, 90, rowOf({ look: high }))).toEqual([90, 0, 90, 90])
  })
})
