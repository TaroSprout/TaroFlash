import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'

const layout = vi.hoisted(() => ({ listeners: {}, unlisten: {} }))
const web = vi.hoisted(() => ({ start: vi.fn(), stop: vi.fn() }))

vi.mock('@/platform/layout', () => ({
  listenToLayoutPlugin: vi.fn((event, listener) => {
    layout.listeners[event] = listener
    layout.unlisten[event] = vi.fn()
    return layout.unlisten[event]
  })
}))

vi.mock('@/layout-context/measurers/web', () => ({
  createWebMeasurer: vi.fn(() => web)
}))

import { createNativeMeasurer, parseReport } from '@/layout-context/measurers/native'

function reportOf(width = 800, insets = { top: 1, right: 2, bottom: 3, left: 4 }) {
  return { width, insets }
}

beforeEach(() => {
  vi.useFakeTimers()
  layout.listeners = {}
  layout.unlisten = {}
  web.start.mockReset()
  web.stop.mockReset()
  delete window.__LAYOUT_START__
})

afterEach(() => {
  vi.useRealTimers()
  delete window.__LAYOUT_START__
})

describe('parseReport', () => {
  test('a valid report parses to a measurement', () => {
    expect(parseReport(reportOf())).toEqual(reportOf())
  })

  test.each([
    ['null', null],
    ['undefined', undefined],
    ['a non-object', 'wide'],
    ['a width of 0', reportOf(0)],
    ['a negative width', reportOf(-5)],
    ['a missing width', { insets: reportOf().insets }],
    ['a non-numeric width', { width: '800', insets: reportOf().insets }],
    ['a NaN width', reportOf(NaN)],
    ['missing insets', { width: 800 }],
    ['null insets', { width: 800, insets: null }],
    ['an inset edge missing', reportOf(800, { top: 0, right: 0, bottom: 0 })],
    ['a non-numeric inset', reportOf(800, { top: 0, right: 0, bottom: '3', left: 0 })],
    ['an infinite inset', reportOf(800, { top: 0, right: Infinity, bottom: 0, left: 0 })]
  ])('%s is rejected', (_label, value) => {
    expect(parseReport(value)).toBeUndefined()
  })
})

describe('createNativeMeasurer', () => {
  test('reports the starting values first', () => {
    window.__LAYOUT_START__ = reportOf(390)
    const report = vi.fn()

    createNativeMeasurer().start(report)

    expect(report).toHaveBeenCalledTimes(1)
    expect(report).toHaveBeenCalledWith(reportOf(390))
  })

  test('starting values keep the web fallback from ever starting', () => {
    window.__LAYOUT_START__ = reportOf(390)

    createNativeMeasurer().start(vi.fn())
    vi.advanceTimersByTime(5000)

    expect(web.start).not.toHaveBeenCalled()
  })

  test('a malformed start reports nothing and the fallback still arms', () => {
    window.__LAYOUT_START__ = { width: 0, insets: reportOf().insets }
    const report = vi.fn()

    createNativeMeasurer().start(report)

    expect(report).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1000)
    expect(web.start).toHaveBeenCalledWith(report)
  })

  test('falls back to the web measurer after 1s of silence', () => {
    const report = vi.fn()

    createNativeMeasurer().start(report)
    vi.advanceTimersByTime(999)
    expect(web.start).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)

    expect(web.start).toHaveBeenCalledWith(report)
  })

  test("the plugin's first valid report before the deadline cancels the fallback", () => {
    const report = vi.fn()
    createNativeMeasurer().start(report)

    layout.listeners.measure(reportOf(500))
    vi.advanceTimersByTime(5000)

    expect(web.start).not.toHaveBeenCalled()
    expect(report).toHaveBeenCalledWith(reportOf(500), undefined)
  })

  test("the plugin's first valid report after the fallback started stops the fallback", () => {
    const report = vi.fn()
    createNativeMeasurer().start(report)
    vi.advanceTimersByTime(1000)

    layout.listeners.measure(reportOf(500))

    expect(web.stop).toHaveBeenCalledTimes(1)
    expect(report).toHaveBeenCalledWith(reportOf(500), undefined)
  })

  test('a rotate message reports with the rotation cause', () => {
    const report = vi.fn()
    createNativeMeasurer().start(report)

    layout.listeners.rotate(reportOf(700))

    expect(report).toHaveBeenCalledWith(reportOf(700), 'rotation')
  })

  test('a malformed plugin message is ignored and leaves the fallback armed', () => {
    const report = vi.fn()
    createNativeMeasurer().start(report)

    layout.listeners.measure({ width: 0 })
    layout.listeners.rotate(null)

    expect(report).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1000)
    expect(web.start).toHaveBeenCalledTimes(1)
  })

  test('stop before the deadline cancels the fallback and unlistens', () => {
    const measurer = createNativeMeasurer()
    measurer.start(vi.fn())

    measurer.stop()
    vi.advanceTimersByTime(5000)

    expect(web.start).not.toHaveBeenCalled()
    expect(layout.unlisten.measure).toHaveBeenCalledTimes(1)
    expect(layout.unlisten.rotate).toHaveBeenCalledTimes(1)
  })

  test('stop while falling back stops the web measurer', () => {
    const measurer = createNativeMeasurer()
    measurer.start(vi.fn())
    vi.advanceTimersByTime(1000)

    measurer.stop()

    expect(web.stop).toHaveBeenCalledTimes(1)
  })

  test('nothing is reported after stop', () => {
    const report = vi.fn()
    const measurer = createNativeMeasurer()
    measurer.start(report)
    measurer.stop()

    layout.listeners.measure(reportOf(500))
    layout.listeners.rotate(reportOf(500))

    expect(report).not.toHaveBeenCalled()
  })
})
