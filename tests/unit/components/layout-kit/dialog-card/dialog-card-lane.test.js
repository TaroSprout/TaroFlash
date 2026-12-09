import { describe, test, expect } from 'vite-plus/test'
import { laneKeyOffset } from '@/components/layout-kit/dialog-card/dialog-card-lane'

function rect(left, top, width, height) {
  return { left, top, width, height, right: left + width, bottom: top + height }
}

describe('laneKeyOffset', () => {
  test('measures the key top from the host top', () => {
    const offset = laneKeyOffset(rect(0, 100, 400, 300), rect(380, 40, 40, 40), 8)

    expect(offset.top).toBe(-60)
  })

  test('measures the end from the host right edge to the gap before the key', () => {
    const offset = laneKeyOffset(rect(0, 100, 400, 300), rect(420, 140, 40, 40), 8)

    expect(offset.end).toBe(-12)
  })

  test('grows the end by the gap', () => {
    const host = rect(10, 0, 300, 200)
    const key = rect(250, 20, 40, 40)

    expect(laneKeyOffset(host, key, 0)).toEqual({ top: 20, end: 60 })
    expect(laneKeyOffset(host, key, 8)).toEqual({ top: 20, end: 68 })
  })
})
