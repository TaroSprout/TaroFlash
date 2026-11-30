import { describe, test, expect } from 'vite-plus/test'
import { localPoint } from '@/layout-context/measurers/surface'

function elementAt(rect) {
  const el = document.createElement('div')
  el.getBoundingClientRect = () => rect

  return el
}

describe('localPoint', () => {
  test('maps a client point to 0..1 coordinates within the element', () => {
    const el = elementAt({ left: 20, top: 40, width: 100, height: 200 })

    expect(localPoint(el, { clientX: 70, clientY: 190 })).toEqual({ x: 0.5, y: 0.75 })
  })

  test('reports the corners as 0 and 1', () => {
    const el = elementAt({ left: 0, top: 0, width: 50, height: 80 })

    expect(localPoint(el, { clientX: 0, clientY: 0 })).toEqual({ x: 0, y: 0 })
    expect(localPoint(el, { clientX: 50, clientY: 80 })).toEqual({ x: 1, y: 1 })
  })

  test('returns points outside the element unclamped', () => {
    const el = elementAt({ left: 0, top: 0, width: 100, height: 100 })

    expect(localPoint(el, { clientX: -50, clientY: 150 })).toEqual({ x: -0.5, y: 1.5 })
  })

  test('falls back to the centre for an element with no size', () => {
    const el = elementAt({ left: 10, top: 10, width: 0, height: 0 })

    expect(localPoint(el, { clientX: 10, clientY: 10 })).toEqual({ x: 0.5, y: 0.5 })
  })
})
