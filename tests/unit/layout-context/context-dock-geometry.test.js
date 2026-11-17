import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import {
  sideDockMeasurement,
  bottomDockMeasurement,
  measurementOf
} from '@tests/helpers/layout-measurement'

let frames
let next_frame_id
let mod
let cover_listener

function runFrames() {
  const queued = [...frames.values()]
  frames.clear()
  queued.forEach((callback) => callback())
}

function fakeMeasurer() {
  const measurer = {
    report: undefined,
    chip: undefined,
    start: vi.fn((on_measure, on_chip, on_snapshot) => {
      measurer.report = on_measure
      measurer.chip = on_chip
      measurer.snapshot = on_snapshot
    }),
    stop: vi.fn()
  }
  return measurer
}

beforeEach(async () => {
  frames = new Map()
  next_frame_id = 1
  cover_listener = undefined
  vi.stubGlobal(
    'requestAnimationFrame',
    vi.fn((callback) => {
      const id = next_frame_id++
      frames.set(id, callback)
      return id
    })
  )
  vi.stubGlobal(
    'cancelAnimationFrame',
    vi.fn((id) => {
      frames.delete(id)
    })
  )
  vi.resetModules()
  vi.doMock('@/layout-context/measurers/web', () => ({ createWebMeasurer: vi.fn() }))
  vi.doMock('@/layout-context/measurers/native', () => ({ createNativeMeasurer: vi.fn() }))
  vi.doMock('@/platform/runtime', () => ({ runtime: vi.fn(() => 'browser') }))
  vi.doMock('@/platform/safe-area', () => ({
    bottomChromeCover: vi.fn((listener) => {
      cover_listener = listener
      return vi.fn()
    })
  }))
  mod = await import('@/layout-context/context')
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.doUnmock('@/layout-context/measurers/web')
  vi.doUnmock('@/layout-context/measurers/native')
  vi.doUnmock('@/platform/runtime')
  vi.doUnmock('@/platform/safe-area')
})

describe('useDockGeometry', () => {
  test('throws before the context is created', () => {
    expect(() => mod.useDockGeometry()).toThrow(/createLayoutContext/)
  })

  test('geometry is null before the first report', () => {
    mod.createLayoutContext(fakeMeasurer())

    const { geometry, previous } = mod.useDockGeometry()

    expect(geometry.value).toBeNull()
    expect(previous.value).toBeNull()
  })

  test('bottom-dock mode drops the inset while the bottom chrome covers it', () => {
    const measurer = fakeMeasurer()
    mod.createLayoutContext(measurer)
    const { geometry } = mod.useDockGeometry()
    measurer.report(bottomDockMeasurement())

    cover_listener(false)
    cover_listener(true)
    runFrames()

    expect(geometry.value.safe_bottom).toBe(0)
  })

  test('a reported measurement and chip reach dockGeometry', () => {
    const measurer = fakeMeasurer()
    mod.createLayoutContext(measurer)
    const { geometry } = mod.useDockGeometry()

    measurer.report(sideDockMeasurement())
    measurer.chip({ x: 867, y: 0, width: 84, height: 84, axis_x: 909 }, 0)

    expect(geometry.value.safe_bottom).toBe(0)
    expect(geometry.value.lane_width).toBe(84)
    expect(geometry.value.box_top).toBe(84)
    expect(geometry.value.axis).toBe(909 - geometry.value.box_start)
  })

  test('a chip update within one layout keeps its move time', () => {
    const measurer = fakeMeasurer()
    mod.createLayoutContext(measurer)
    const { geometry } = mod.useDockGeometry()
    measurer.report(sideDockMeasurement())
    expect(geometry.value.move).toBe(0)

    measurer.chip({ x: 867, y: 0, width: 84, height: 84, axis_x: 909 }, 0.25)

    expect(geometry.value.move).toBe(0.25)
  })

  test('a new layout reports move 0 so the dock jumps rather than glides', () => {
    const measurer = fakeMeasurer()
    mod.createLayoutContext(measurer)
    const { geometry } = mod.useDockGeometry()
    measurer.report(sideDockMeasurement())
    measurer.chip({ x: 867, y: 0, width: 84, height: 84, axis_x: 909 }, 0.25)

    measurer.report(bottomDockMeasurement())
    runFrames()

    expect(geometry.value.move).toBe(0)
  })

  test('previous holds the outgoing geometry after the layout changes', () => {
    const measurer = fakeMeasurer()
    mod.createLayoutContext(measurer)
    const { geometry, previous } = mod.useDockGeometry()
    measurer.report(sideDockMeasurement())
    const outgoing = geometry.value

    measurer.report(bottomDockMeasurement())
    runFrames()

    expect(previous.value).toEqual(outgoing)
    expect(geometry.value.safe_bottom).toBe(34)
  })

  test('previous survives a chip report after a mode switch', () => {
    const measurer = fakeMeasurer()
    mod.createLayoutContext(measurer)
    const { geometry, previous } = mod.useDockGeometry()
    measurer.report(sideDockMeasurement())
    const outgoing = geometry.value
    measurer.report(bottomDockMeasurement())
    runFrames()
    expect(previous.value).toEqual(outgoing)

    measurer.chip({ x: 867, y: 0, width: 84, height: 84, axis_x: 909 }, 0)
    runFrames()

    expect(previous.value).toEqual(outgoing)
  })

  test('previous survives a same-mode re-measure after a mode switch', () => {
    const measurer = fakeMeasurer()
    mod.createLayoutContext(measurer)
    const { geometry, previous } = mod.useDockGeometry()
    measurer.report(sideDockMeasurement())
    const outgoing = geometry.value
    measurer.report(bottomDockMeasurement())
    runFrames()
    const before = geometry.value

    measurer.report(measurementOf(390, { bottom: 20 }, { viewport_height: 844 }))
    runFrames()

    expect(geometry.value).not.toBe(before)
    expect(previous.value).toEqual(outgoing)
  })

  test('a later mode switch replaces previous with the geometry it left', () => {
    const measurer = fakeMeasurer()
    mod.createLayoutContext(measurer)
    const { geometry, previous } = mod.useDockGeometry()
    measurer.report(sideDockMeasurement())
    const first = geometry.value
    measurer.report(bottomDockMeasurement())
    runFrames()
    const second = geometry.value
    expect(previous.value).toEqual(first)

    measurer.report(sideDockMeasurement())
    runFrames()

    expect(previous.value).toEqual(second)
    expect(previous.value).not.toEqual(first)
  })

  test('a chip re-reported with identical frame leaves the geometry object untouched', () => {
    const measurer = fakeMeasurer()
    mod.createLayoutContext(measurer)
    const { geometry } = mod.useDockGeometry()
    measurer.report(sideDockMeasurement())
    measurer.chip({ x: 867, y: 0, width: 84, height: 84, axis_x: 909 }, 0)
    const settled = geometry.value

    measurer.chip({ x: 867, y: 0, width: 84, height: 84, axis_x: 909 }, 0)
    runFrames()

    expect(geometry.value).toBe(settled)
  })

  test('a snapshot with no chip clears the chip from the geometry', () => {
    const measurer = fakeMeasurer()
    mod.createLayoutContext(measurer)
    const { geometry } = mod.useDockGeometry()
    measurer.report(sideDockMeasurement())
    measurer.chip({ x: 867, y: 0, width: 84, height: 84, axis_x: 909 }, 0)
    expect(geometry.value.box_top).toBe(84)

    measurer.chip(null, 0)

    expect(geometry.value.box_top).toBe(76)
  })

  test('a rotation report then its chip lands without waiting for a frame', () => {
    const measurer = fakeMeasurer()
    mod.createLayoutContext(measurer)
    const { geometry } = mod.useDockGeometry()
    measurer.report(sideDockMeasurement())
    measurer.chip({ x: 867, y: 0, width: 84, height: 84, axis_x: 909 }, 0)
    expect(geometry.value.box_top).toBe(84)
    measurer.chip({ x: 867, y: 0, width: 84, height: 90, axis_x: 909 }, 0.4)
    expect(geometry.value.move).toBe(0.4)

    measurer.report(
      sideDockMeasurement({ insets: { top: 0, right: 90, bottom: 21, left: 0 } }),
      'rotation'
    )
    window.dispatchEvent(new Event('resize'))
    runFrames()
    expect(geometry.value.move).toBe(0)
    measurer.chip({ x: 867, y: 0, width: 84, height: 100, axis_x: 909 }, 0.3)

    expect(geometry.value.box_top).toBe(100)
    expect(geometry.value.move).toBe(0.3)
  })

  test('a chip with a zero duration moves with the 0.5s fallback', () => {
    const measurer = fakeMeasurer()
    mod.createLayoutContext(measurer)
    const { geometry } = mod.useDockGeometry()
    measurer.report(sideDockMeasurement())
    expect(geometry.value.move).toBe(0)

    measurer.chip({ x: 867, y: 0, width: 84, height: 84, axis_x: 909 }, 0)

    expect(geometry.value.move).toBe(0.5)
  })
})
