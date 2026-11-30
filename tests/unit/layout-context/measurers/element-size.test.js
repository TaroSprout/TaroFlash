import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'

let measurer
let observers

class FakeResizeObserver {
  constructor(callback) {
    this.callback = callback
    this.observe = vi.fn()
    this.unobserve = vi.fn()
    observers.push(this)
  }
}

beforeEach(async () => {
  vi.resetModules()
  observers = []
  vi.stubGlobal('ResizeObserver', FakeResizeObserver)
  measurer = await import('@/layout-context/measurers/element-size')
})

afterEach(() => {
  vi.unstubAllGlobals()
})

function sizedElement(width, height) {
  const el = document.createElement('div')
  Object.defineProperty(el, 'clientWidth', { value: width })
  Object.defineProperty(el, 'clientHeight', { value: height })

  return el
}

function report(target, inlineSize, blockSize) {
  observers[0].callback([{ target, contentBoxSize: [{ inlineSize, blockSize }] }])
}

describe('readElementSize', () => {
  test('reads the client size', () => {
    expect(measurer.readElementSize(sizedElement(120, 80))).toEqual({ width: 120, height: 80 })
  })
})

describe('observeElementSize', () => {
  test('shares one observer across elements', () => {
    measurer.observeElementSize(sizedElement(1, 1), vi.fn())
    measurer.observeElementSize(sizedElement(1, 1), vi.fn())

    expect(observers).toHaveLength(1)
    expect(observers[0].observe).toHaveBeenCalledTimes(2)
  })

  test('calls back only for the element that resized', () => {
    const first = sizedElement(1, 1)
    const second = sizedElement(1, 1)
    const onFirst = vi.fn()
    const onSecond = vi.fn()
    measurer.observeElementSize(first, onFirst)
    measurer.observeElementSize(second, onSecond)

    report(first, 300, 200)

    expect(onFirst).toHaveBeenCalledWith({ width: 300, height: 200 })
    expect(onSecond).not.toHaveBeenCalled()
  })

  test('falls back to the content rect without a content box size', () => {
    const el = sizedElement(1, 1)
    const onSize = vi.fn()
    measurer.observeElementSize(el, onSize)

    observers[0].callback([{ target: el, contentRect: { width: 40, height: 30 } }])

    expect(onSize).toHaveBeenCalledWith({ width: 40, height: 30 })
  })

  test('stops calling back once unobserved', () => {
    const el = sizedElement(1, 1)
    const onSize = vi.fn()
    const stop = measurer.observeElementSize(el, onSize)

    stop()
    report(el, 10, 10)

    expect(observers[0].unobserve).toHaveBeenCalledWith(el)
    expect(onSize).not.toHaveBeenCalled()
  })

  test('a stale stop leaves a newer callback for the same element in place', () => {
    const el = sizedElement(1, 1)
    const stale = measurer.observeElementSize(el, vi.fn())
    const onSize = vi.fn()
    measurer.observeElementSize(el, onSize)

    stale()
    report(el, 10, 10)

    expect(onSize).toHaveBeenCalledWith({ width: 10, height: 10 })
  })
})
