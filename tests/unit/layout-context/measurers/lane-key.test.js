import { describe, test, expect } from 'vite-plus/test'
import { measureLaneKeyOffset } from '@/layout-context/measurers/lane-key'

function elementAt(left, top, width, height) {
  const el = document.createElement('div')
  el.getBoundingClientRect = () => ({
    left,
    top,
    width,
    height,
    right: left + width,
    bottom: top + height
  })

  return el
}

describe('measureLaneKeyOffset', () => {
  test('measures the key top from the host top', () => {
    const offset = measureLaneKeyOffset(elementAt(0, 100, 400, 300), elementAt(380, 40, 40, 40), 8)

    expect(offset.top).toBe(-60)
  })

  test('measures the end from the host right edge to the gap before the key', () => {
    const offset = measureLaneKeyOffset(elementAt(0, 100, 400, 300), elementAt(420, 140, 40, 40), 8)

    expect(offset.end).toBe(-12)
  })

  test('grows the end by the gap', () => {
    const host = elementAt(10, 0, 300, 200)
    const key = elementAt(250, 20, 40, 40)

    expect(measureLaneKeyOffset(host, key, 0)).toEqual({ top: 20, end: 60 })
    expect(measureLaneKeyOffset(host, key, 8)).toEqual({ top: 20, end: 68 })
  })
})
