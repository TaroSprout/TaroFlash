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

import {
  createNativeMeasurer,
  parseReport,
  parseStatusChip
} from '@/layout-context/measurers/native'
import { CHIP } from '../../../helpers/status-chip'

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

describe('parseStatusChip', () => {
  test('a valid chip parses to its frame', () => {
    expect(parseStatusChip(CHIP)).toEqual(CHIP)
  })

  test('a positive duration is kept', () => {
    expect(parseStatusChip({ ...CHIP, duration: 0.35 })).toEqual({ ...CHIP, duration: 0.35 })
  })

  test.each([
    ['zero', 0],
    ['negative', -1],
    ['NaN', NaN],
    ['a string', '0.3']
  ])('a duration of %s is dropped while the chip stays valid', (_label, duration) => {
    expect(parseStatusChip({ ...CHIP, duration })).toEqual(CHIP)
  })

  test.each([
    ['positive', 418.17],
    ['zero', 0],
    ['negative', -12]
  ])('a finite %s axis_x is kept', (_label, axis_x) => {
    expect(parseStatusChip({ ...CHIP, axis_x })).toEqual({ ...CHIP, axis_x })
  })

  test.each([
    ['NaN', NaN],
    ['Infinity', Infinity],
    ['-Infinity', -Infinity],
    ['a string', '418']
  ])('an axis_x of %s is dropped while the chip stays valid', (_label, axis_x) => {
    expect(parseStatusChip({ ...CHIP, axis_x })).toEqual(CHIP)
  })

  test('a zero or negative x and y are valid', () => {
    expect(parseStatusChip({ ...CHIP, x: 0, y: -4 })).toEqual({ ...CHIP, x: 0, y: -4 })
  })

  test.each([
    ['undefined', undefined],
    ['null', null],
    ['a non-object', 'chip'],
    ['a missing x', { y: 1, width: 10, height: 10 }],
    ['a missing y', { x: 1, width: 10, height: 10 }],
    ['a missing width', { x: 1, y: 1, height: 10 }],
    ['a missing height', { x: 1, y: 1, width: 10 }],
    ['a non-numeric x', { ...CHIP, x: '1' }],
    ['an infinite y', { ...CHIP, y: Infinity }],
    ['a NaN x', { ...CHIP, x: NaN }],
    ['a zero width', { ...CHIP, width: 0 }],
    ['a negative height', { ...CHIP, height: -3 }],
    ['an infinite width', { ...CHIP, width: Infinity }]
  ])('%s is rejected', (_label, value) => {
    expect(parseStatusChip(value)).toBeUndefined()
  })
})

describe('parseReport with a status chip', () => {
  test('a valid chip rides along on the report', () => {
    expect(parseReport({ ...reportOf(), status_chip: CHIP })).toEqual({
      ...reportOf(),
      status_chip: CHIP
    })
  })

  test('a report without a chip has no status_chip key', () => {
    expect(parseReport(reportOf())).not.toHaveProperty('status_chip')
  })

  test('a malformed chip is dropped and the measurement survives', () => {
    const parsed = parseReport({ ...reportOf(), status_chip: { ...CHIP, width: 0 } })

    expect(parsed).toEqual(reportOf())
    expect(parsed).not.toHaveProperty('status_chip')
  })

  test('a valid chip does not rescue an invalid measurement', () => {
    expect(parseReport({ ...reportOf(0), status_chip: CHIP })).toBeUndefined()
  })
})

describe('parseReport viewport_height', () => {
  test('a positive viewport_height is kept', () => {
    expect(parseReport({ ...reportOf(), viewport_height: 669 })).toEqual({
      ...reportOf(),
      viewport_height: 669
    })
  })

  test.each([
    ['zero', 0],
    ['negative', -669],
    ['NaN', NaN],
    ['Infinity', Infinity],
    ['a string', '669']
  ])(
    'a viewport_height of %s is dropped while the measurement is kept',
    (_label, viewport_height) => {
      const parsed = parseReport({ ...reportOf(), viewport_height })

      expect(parsed).toEqual(reportOf())
      expect(parsed).not.toHaveProperty('viewport_height')
    }
  )

  test('an axis_x on the report chip is kept', () => {
    expect(parseReport({ ...reportOf(), status_chip: { ...CHIP, axis_x: 0 } })).toEqual({
      ...reportOf(),
      status_chip: { ...CHIP, axis_x: 0 }
    })
  })

  test('a non-finite axis_x on the report chip is dropped and the chip kept', () => {
    expect(parseReport({ ...reportOf(), status_chip: { ...CHIP, axis_x: NaN } })).toEqual({
      ...reportOf(),
      status_chip: CHIP
    })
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

  test('starting values with a chip report the measurement without the chip, then the chip', () => {
    window.__LAYOUT_START__ = { ...reportOf(390), status_chip: CHIP }
    const report = vi.fn()
    const chip = vi.fn()

    createNativeMeasurer().start(report, chip)

    expect(report).toHaveBeenCalledWith(reportOf(390))
    expect(chip).toHaveBeenCalledTimes(1)
    expect(chip).toHaveBeenCalledWith(CHIP)
  })

  test('starting values without a chip do not report a chip', () => {
    window.__LAYOUT_START__ = reportOf(390)
    const chip = vi.fn()

    createNativeMeasurer().start(vi.fn(), chip)

    expect(chip).not.toHaveBeenCalled()
  })

  test('starting values with a chip tolerate a missing chip callback', () => {
    window.__LAYOUT_START__ = { ...reportOf(390), status_chip: CHIP }
    const report = vi.fn()

    expect(() => createNativeMeasurer().start(report)).not.toThrow()
    expect(report).toHaveBeenCalledWith(reportOf(390))
  })

  test('a measure message with a chip reports the measurement and the chip separately', () => {
    const report = vi.fn()
    const chip = vi.fn()
    createNativeMeasurer().start(report, chip)

    layout.listeners.measure({ ...reportOf(500), status_chip: { ...CHIP, duration: 0.3 } })

    expect(report).toHaveBeenCalledWith(reportOf(500), undefined)
    expect(chip).toHaveBeenCalledWith({ ...CHIP, duration: 0.3 })
  })

  test('a measure message without a chip sends null', () => {
    const chip = vi.fn()
    createNativeMeasurer().start(vi.fn(), chip)

    layout.listeners.measure(reportOf(500))

    expect(chip).toHaveBeenCalledWith(null)
  })

  test('a measure message with a malformed chip sends null', () => {
    const chip = vi.fn()
    createNativeMeasurer().start(vi.fn(), chip)

    layout.listeners.measure({ ...reportOf(500), status_chip: { ...CHIP, height: 0 } })

    expect(chip).toHaveBeenCalledWith(null)
  })

  test('a rotate message ignores the chip', () => {
    const report = vi.fn()
    const chip = vi.fn()
    createNativeMeasurer().start(report, chip)

    layout.listeners.rotate({ ...reportOf(700), status_chip: CHIP })

    expect(report).toHaveBeenCalledWith(reportOf(700), 'rotation')
    expect(chip).not.toHaveBeenCalled()
  })

  test('a measure message tolerates a missing chip callback', () => {
    const report = vi.fn()
    createNativeMeasurer().start(report)

    expect(() => layout.listeners.measure({ ...reportOf(500), status_chip: CHIP })).not.toThrow()
    expect(report).toHaveBeenCalledWith(reportOf(500), undefined)
  })

  test('a malformed measure message reports no chip', () => {
    const chip = vi.fn()
    createNativeMeasurer().start(vi.fn(), chip)

    layout.listeners.measure({ width: 0, status_chip: CHIP })

    expect(chip).not.toHaveBeenCalled()
  })

  test('a chip event updates the chip without touching the measurement', () => {
    const report = vi.fn()
    const chip = vi.fn()
    createNativeMeasurer().start(report, chip)

    layout.listeners.chip({ ...reportOf(500), status_chip: { ...CHIP, x: 140 } })

    expect(chip).toHaveBeenCalledWith({ ...CHIP, x: 140 })
    expect(report).not.toHaveBeenCalled()
  })

  test('a chip event keeps the web fallback armed', () => {
    const chip = vi.fn()
    createNativeMeasurer().start(vi.fn(), chip)

    layout.listeners.chip({ status_chip: CHIP })
    vi.advanceTimersByTime(1000)

    expect(web.start).toHaveBeenCalledTimes(1)
  })

  test.each([
    ['no chip', { width: 500 }],
    ['a malformed chip', { status_chip: { ...CHIP, width: -1 } }],
    ['null', null],
    ['a non-object', 'chip']
  ])('a chip event with %s sends null', (_label, message) => {
    const chip = vi.fn()
    createNativeMeasurer().start(vi.fn(), chip)

    layout.listeners.chip(message)

    expect(chip).toHaveBeenCalledWith(null)
  })

  test('a chip event tolerates a missing chip callback', () => {
    createNativeMeasurer().start(vi.fn())

    expect(() => layout.listeners.chip({ status_chip: CHIP })).not.toThrow()
  })

  test('stop unlistens the chip event', () => {
    const measurer = createNativeMeasurer()
    measurer.start(vi.fn(), vi.fn())

    measurer.stop()

    expect(layout.unlisten.chip).toHaveBeenCalledTimes(1)
  })

  test('stop clears the chip so late events report nothing', () => {
    const chip = vi.fn()
    const measurer = createNativeMeasurer()
    measurer.start(vi.fn(), chip)
    measurer.stop()

    layout.listeners.chip({ status_chip: CHIP })
    layout.listeners.measure({ ...reportOf(500), status_chip: CHIP })

    expect(chip).not.toHaveBeenCalled()
  })
})
