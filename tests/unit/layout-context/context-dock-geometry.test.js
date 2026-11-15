import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'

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
    start: vi.fn((on_measure, on_chip) => {
      measurer.report = on_measure
      measurer.chip = on_chip
    }),
    stop: vi.fn()
  }
  return measurer
}

function sideDockMeasurement(overrides = {}) {
  return {
    width: 951,
    viewport_height: 669,
    insets: { top: 0, right: 84, bottom: 21, left: 0 },
    ...overrides
  }
}

function bottomDockMeasurement() {
  return {
    width: 390,
    viewport_height: 844,
    insets: { top: 0, right: 0, bottom: 34, left: 0 }
  }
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

  test('side-dock mode with a bottom inset gives safe_bottom 0', () => {
    const measurer = fakeMeasurer()
    mod.createLayoutContext(measurer)
    const { geometry } = mod.useDockGeometry()

    measurer.report(sideDockMeasurement())

    expect(geometry.value.safe_bottom).toBe(0)
  })

  test('bottom-dock mode keeps the bottom inset', () => {
    const measurer = fakeMeasurer()
    mod.createLayoutContext(measurer)
    const { geometry } = mod.useDockGeometry()

    measurer.report(bottomDockMeasurement())

    expect(geometry.value.safe_bottom).toBe(34)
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

  test('a chip far from y 0 is ignored: default box top, axis at the lane centre', () => {
    const measurer = fakeMeasurer()
    mod.createLayoutContext(measurer)
    const { geometry } = mod.useDockGeometry()
    measurer.report(sideDockMeasurement())
    const default_top = geometry.value.box_top

    measurer.chip({ x: 777, y: 382, width: 174, height: 84 })

    expect(geometry.value.box_top).toBe(default_top)
    expect(geometry.value.axis).toBe(951 - geometry.value.lane_centre - geometry.value.box_start)
  })

  test('a chip at y near 0 overlapping the lane clears the box and sets the axis from axis_x', () => {
    const measurer = fakeMeasurer()
    mod.createLayoutContext(measurer)
    const { geometry } = mod.useDockGeometry()
    measurer.report(sideDockMeasurement())

    measurer.chip({ x: 777, y: 0, width: 174, height: 84, axis_x: 880 })

    expect(geometry.value.box_top).toBe(84)
    expect(geometry.value.axis).toBe(880 - geometry.value.box_start)
  })

  test('a chip update within one layout keeps its move time', () => {
    const measurer = fakeMeasurer()
    mod.createLayoutContext(measurer)
    const { geometry } = mod.useDockGeometry()
    measurer.report(sideDockMeasurement())
    expect(geometry.value.move).toBe(0)

    measurer.chip({ x: 777, y: 0, width: 174, height: 84, axis_x: 880, duration: 0.25 })

    expect(geometry.value.move).toBe(0.25)
  })

  test('a new layout reports move 0 so the dock jumps rather than glides', () => {
    const measurer = fakeMeasurer()
    mod.createLayoutContext(measurer)
    const { geometry } = mod.useDockGeometry()
    measurer.report(sideDockMeasurement())
    measurer.chip({ x: 777, y: 0, width: 174, height: 84, axis_x: 880, duration: 0.25 })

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

  test('a chip re-reported with identical frame leaves the geometry object untouched', () => {
    const measurer = fakeMeasurer()
    mod.createLayoutContext(measurer)
    const { geometry } = mod.useDockGeometry()
    measurer.report(sideDockMeasurement())
    measurer.chip({ x: 777, y: 0, width: 174, height: 84, axis_x: 880 })
    const settled = geometry.value

    measurer.chip({ x: 777, y: 0, width: 174, height: 84, axis_x: 880 })
    runFrames()

    expect(geometry.value).toBe(settled)
  })

  test('a chip held over from before a rotation is ignored until a fresh chip arrives', () => {
    const measurer = fakeMeasurer()
    mod.createLayoutContext(measurer)
    const { geometry } = mod.useDockGeometry()
    measurer.report(sideDockMeasurement())
    measurer.chip({ x: 777, y: 0, width: 174, height: 84, axis_x: 880 })
    expect(geometry.value.box_top).toBe(84)

    measurer.report(sideDockMeasurement({ viewport_height: 700 }), 'rotation')
    window.dispatchEvent(new Event('resize'))
    runFrames()

    expect(geometry.value.box_top).toBe(76)
  })
})
