import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { createWebMeasurer } from '@/layout-context/measurers/web'

let resize_observer
let style

function setVisibility(state) {
  Object.defineProperty(document, 'visibilityState', { value: state, configurable: true })
}

function styleOf(overrides = {}) {
  return {
    width: '800px',
    paddingTop: '0px',
    paddingRight: '0px',
    paddingBottom: '0px',
    paddingLeft: '0px',
    ...overrides
  }
}

beforeEach(() => {
  style = styleOf()
  resize_observer = vi.fn()
  vi.stubGlobal('ResizeObserver', resize_observer)
  vi.spyOn(window, 'getComputedStyle').mockImplementation(() => style)
  setVisibility('visible')
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  document.documentElement
    .querySelectorAll('[data-testid="layout-probe"]')
    .forEach((el) => el.remove())
})

describe('createWebMeasurer', () => {
  test('reports the width and insets once on start', () => {
    style = styleOf({
      width: '700px',
      paddingTop: '1px',
      paddingRight: '2px',
      paddingBottom: '3px',
      paddingLeft: '4px'
    })
    const report = vi.fn()

    createWebMeasurer().start(report)

    expect(report).toHaveBeenCalledTimes(1)
    expect(report).toHaveBeenCalledWith({
      width: 700,
      insets: { top: 1, right: 2, bottom: 3, left: 4 }
    })
  })

  test('a 0-wide read is not reported', () => {
    style = styleOf({ width: '0px' })
    const report = vi.fn()

    createWebMeasurer().start(report)
    window.dispatchEvent(new Event('resize'))

    expect(report).not.toHaveBeenCalled()
  })

  test('an unparsable width is not reported', () => {
    style = styleOf({ width: 'auto' })
    const report = vi.fn()

    createWebMeasurer().start(report)

    expect(report).not.toHaveBeenCalled()
  })

  test('unparsable insets read as 0', () => {
    style = styleOf({ paddingTop: '', paddingLeft: 'auto' })
    const report = vi.fn()

    createWebMeasurer().start(report)

    expect(report.mock.calls[0][0].insets).toEqual({ top: 0, right: 0, bottom: 0, left: 0 })
  })

  test('re-reads on window resize', () => {
    const report = vi.fn()
    createWebMeasurer().start(report)
    style = styleOf({ width: '900px' })

    window.dispatchEvent(new Event('resize'))

    expect(report).toHaveBeenLastCalledWith(expect.objectContaining({ width: 900 }))
  })

  test('start creates no ResizeObserver', () => {
    createWebMeasurer().start(vi.fn())

    expect(resize_observer).not.toHaveBeenCalled()
  })

  test('re-reads when the page becomes visible', () => {
    const report = vi.fn()
    createWebMeasurer().start(report)
    report.mockClear()

    document.dispatchEvent(new Event('visibilitychange'))

    expect(report).toHaveBeenCalledTimes(1)
  })

  test('does not re-read when the page becomes hidden', () => {
    const report = vi.fn()
    createWebMeasurer().start(report)
    report.mockClear()
    setVisibility('hidden')

    document.dispatchEvent(new Event('visibilitychange'))

    expect(report).not.toHaveBeenCalled()
  })

  test('adds a hidden probe on start and removes it on stop', () => {
    const measurer = createWebMeasurer()

    measurer.start(vi.fn())
    expect(document.documentElement.querySelector('[data-testid="layout-probe"]')).not.toBeNull()

    measurer.stop()
    expect(document.documentElement.querySelector('[data-testid="layout-probe"]')).toBeNull()
  })

  test('reports nothing after stop', () => {
    const report = vi.fn()
    const measurer = createWebMeasurer()
    measurer.start(report)
    measurer.stop()
    report.mockClear()

    window.dispatchEvent(new Event('resize'))
    document.dispatchEvent(new Event('visibilitychange'))

    expect(report).not.toHaveBeenCalled()
  })

  test('stop before start is harmless', () => {
    expect(() => createWebMeasurer().stop()).not.toThrow()
  })
})
