import { describe, test, expect, vi, afterEach } from 'vite-plus/test'
import { inSight, observeSight } from '@/layout-context/measurers/sight'

afterEach(() => {
  vi.unstubAllGlobals()
})

function boxed({ top, left = 0, height = 100, width = 100 }) {
  const el = document.createElement('div')
  el.getBoundingClientRect = () => ({
    top,
    left,
    bottom: top + height,
    right: left + width,
    width,
    height
  })

  return el
}

describe('inSight', () => {
  const root = boxed({ top: 0, height: 300 })

  test('sees an element inside the root', () => {
    expect(inSight(root, boxed({ top: 100 }))).toBe(true)
  })

  test('sees an element only partly inside the root', () => {
    expect(inSight(root, boxed({ top: 250 }))).toBe(true)
  })

  test('does not see an element below the root', () => {
    expect(inSight(root, boxed({ top: 301 }))).toBe(false)
  })

  test('does not see an element beside the root', () => {
    expect(inSight(root, boxed({ top: 100, left: 101 }))).toBe(false)
  })
})

describe('observeSight', () => {
  function stubObserver() {
    const observers = []
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(callback, options) {
          this.callback = callback
          this.options = options
          this.observe = vi.fn()
          this.disconnect = vi.fn()
          observers.push(this)
        }
      }
    )

    return observers
  }

  test('roots the observer on the given element', () => {
    const observers = stubObserver()
    const root = document.createElement('div')

    observeSight(root, vi.fn())

    expect(observers[0].options).toEqual({ root })
  })

  test('reports whether each observed element is in sight', () => {
    const observers = stubObserver()
    const onSight = vi.fn()
    const near = document.createElement('div')
    const far = document.createElement('div')

    const sight = observeSight(document.createElement('div'), onSight)
    sight.observe(near)
    observers[0].callback([
      { target: near, isIntersecting: true },
      { target: far, isIntersecting: false }
    ])

    expect(observers[0].observe).toHaveBeenCalledWith(near)
    expect(onSight.mock.calls).toEqual([[{ el: near, seen: true }], [{ el: far, seen: false }]])
  })

  test('disconnects the observer', () => {
    const observers = stubObserver()

    observeSight(document.createElement('div'), vi.fn()).disconnect()

    expect(observers[0].disconnect).toHaveBeenCalled()
  })
})
