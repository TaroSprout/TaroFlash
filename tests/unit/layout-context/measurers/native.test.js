import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'

const layout = vi.hoisted(() => ({
  listener: undefined,
  unlisten: undefined,
  getSnapshot: undefined,
  didPaint: undefined
}))
const web = vi.hoisted(() => ({ start: vi.fn(), stop: vi.fn() }))

vi.mock('@/platform/layout', () => ({
  listenToLayoutPlugin: vi.fn((listener) => {
    layout.listener = listener
    layout.unlisten = vi.fn()
    return layout.unlisten
  }),
  getSnapshot: vi.fn(() => layout.getSnapshot()),
  didPaint: vi.fn((args) => layout.didPaint(args))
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

let frames
let next_frame_id

function runFrames() {
  const queued = [...frames.values()]
  frames.clear()
  queued.forEach((callback) => callback())
}

function applyingSink() {
  return vi.fn((_measurement, _cause, on_applied) => on_applied())
}

function deliveryOf(revision, snapshot = reportOf(), extra = {}) {
  return { revision, snapshot, ...extra }
}

beforeEach(() => {
  vi.useFakeTimers()
  frames = new Map()
  next_frame_id = 1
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
  layout.listener = undefined
  layout.unlisten = undefined
  layout.getSnapshot = vi.fn(() => new Promise(() => {}))
  layout.didPaint = vi.fn()
  web.start.mockReset()
  web.stop.mockReset()
  delete window.__LAYOUT_START__
})

afterEach(() => {
  vi.unstubAllGlobals()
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

  test('a duration on the chip is not carried onto it', () => {
    expect(parseStatusChip({ ...CHIP, duration: 0.35 })).toEqual(CHIP)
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
})

describe('createNativeMeasurer', () => {
  describe('the starting delivery', () => {
    test('reports the starting snapshot without a cause', () => {
      window.__LAYOUT_START__ = deliveryOf(1, reportOf(390))
      const snapshot = vi.fn()

      createNativeMeasurer().start(vi.fn(), undefined, snapshot)

      expect(snapshot).toHaveBeenCalledTimes(1)
      expect(snapshot).toHaveBeenCalledWith(reportOf(390), undefined, expect.any(Function))
    })

    test('a starting snapshot keeps the web fallback from ever starting', () => {
      const snapshot = vi.fn()
      window.__LAYOUT_START__ = deliveryOf(1, reportOf(390))

      createNativeMeasurer().start(vi.fn(), undefined, snapshot)
      vi.advanceTimersByTime(5000)

      expect(web.start).not.toHaveBeenCalled()
    })

    test('asks the plugin for exactly one snapshot', () => {
      const snapshot = vi.fn()
      window.__LAYOUT_START__ = deliveryOf(1, reportOf(390))

      createNativeMeasurer().start(vi.fn(), undefined, snapshot)

      expect(layout.getSnapshot).toHaveBeenCalledTimes(1)
    })

    test('subscribes to the plugin', () => {
      const snapshot = vi.fn()
      createNativeMeasurer().start(vi.fn(), undefined, snapshot)

      expect(layout.listener).toBeTypeOf('function')
    })

    test('a malformed start reports nothing and the fallback still arms', () => {
      window.__LAYOUT_START__ = deliveryOf(1, { width: 0, insets: reportOf().insets })
      const report = vi.fn()
      const snapshot = vi.fn()

      createNativeMeasurer().start(report, undefined, snapshot)

      expect(snapshot).not.toHaveBeenCalled()
      vi.advanceTimersByTime(1000)
      expect(web.start).toHaveBeenCalledWith(report)
    })

    test.each([
      ['a string', 'start'],
      ['null', null],
      ['a number', 7],
      ['a NaN revision', { revision: NaN, snapshot: reportOf(390) }],
      ['a string revision', { revision: '1', snapshot: reportOf(390) }]
    ])('a start that is %s applies nothing and the fallback arms', (_label, start) => {
      window.__LAYOUT_START__ = start
      const report = vi.fn()
      const snapshot = vi.fn()

      createNativeMeasurer().start(report, undefined, snapshot)

      expect(snapshot).not.toHaveBeenCalled()
      vi.advanceTimersByTime(1000)
      expect(web.start).toHaveBeenCalledWith(report)
    })

    test('a missing start applies nothing and the fallback arms', () => {
      const report = vi.fn()
      const snapshot = vi.fn()

      createNativeMeasurer().start(report, undefined, snapshot)

      expect(snapshot).not.toHaveBeenCalled()
      vi.advanceTimersByTime(999)
      expect(web.start).not.toHaveBeenCalled()
      vi.advanceTimersByTime(1)
      expect(web.start).toHaveBeenCalledWith(report)
    })

    test('a start with no usable snapshot reports no chip either', () => {
      window.__LAYOUT_START__ = deliveryOf(1, { ...reportOf(0), status_chip: CHIP })
      const chip = vi.fn()

      createNativeMeasurer().start(vi.fn(), chip, vi.fn())

      expect(chip).not.toHaveBeenCalled()
    })

    test('a valid plugin delivery after an invalid start applies and cancels the fallback', () => {
      window.__LAYOUT_START__ = { revision: 1, snapshot: { width: 0 } }
      const snapshot = vi.fn()
      createNativeMeasurer().start(vi.fn(), undefined, snapshot)

      layout.listener(deliveryOf(1, reportOf(500)))
      vi.advanceTimersByTime(5000)

      expect(snapshot).toHaveBeenCalledWith(reportOf(500), undefined, expect.any(Function))
      expect(web.start).not.toHaveBeenCalled()
    })

    test('a plugin delivery above the start revision is applied after it', () => {
      window.__LAYOUT_START__ = deliveryOf(2, reportOf(390))
      const snapshot = vi.fn()
      createNativeMeasurer().start(vi.fn(), undefined, snapshot)

      layout.listener(deliveryOf(3, reportOf(500)))

      expect(snapshot.mock.calls.map(([measurement]) => measurement.width)).toEqual([390, 500])
    })

    test('a plugin delivery below the start revision is ignored', () => {
      window.__LAYOUT_START__ = deliveryOf(5, reportOf(390))
      const snapshot = vi.fn()
      const chip = vi.fn()
      createNativeMeasurer().start(vi.fn(), chip, snapshot)

      layout.listener(deliveryOf(4, reportOf(500)))
      layout.listener(deliveryOf(5, reportOf(600)))

      expect(snapshot).toHaveBeenCalledTimes(1)
      expect(chip).toHaveBeenCalledTimes(1)
    })

    test('a start without a revision is ignored', () => {
      window.__LAYOUT_START__ = { snapshot: reportOf(390) }
      const snapshot = vi.fn()

      createNativeMeasurer().start(vi.fn(), undefined, snapshot)

      expect(snapshot).not.toHaveBeenCalled()
    })

    test('the starting chip is reported before the measurement with a zero duration', () => {
      window.__LAYOUT_START__ = deliveryOf(1, { ...reportOf(390), status_chip: CHIP })
      const snapshot = vi.fn()
      const chip = vi.fn()

      createNativeMeasurer().start(vi.fn(), chip, snapshot)

      expect(snapshot).toHaveBeenCalledWith(reportOf(390), undefined, expect.any(Function))
      expect(chip).toHaveBeenCalledTimes(1)
      expect(chip).toHaveBeenCalledWith(CHIP, 0)
      expect(chip.mock.invocationCallOrder[0]).toBeLessThan(snapshot.mock.invocationCallOrder[0])
    })

    test('a starting snapshot with no chip clears the chip', () => {
      const snapshot = vi.fn()
      window.__LAYOUT_START__ = deliveryOf(1, reportOf(390))
      const chip = vi.fn()

      createNativeMeasurer().start(vi.fn(), chip, snapshot)

      expect(chip).toHaveBeenCalledWith(null, 0)
    })

    test('tolerates a missing chip callback', () => {
      window.__LAYOUT_START__ = deliveryOf(1, { ...reportOf(390), status_chip: CHIP })
      const snapshot = vi.fn()

      expect(() => createNativeMeasurer().start(vi.fn(), undefined, snapshot)).not.toThrow()
      expect(snapshot).toHaveBeenCalledWith(reportOf(390), undefined, expect.any(Function))
    })
  })

  describe('the snapshot read', () => {
    test('a snapshot the read resolves with is applied', async () => {
      layout.getSnapshot = vi.fn(() => Promise.resolve(deliveryOf(4, reportOf(500))))
      const snapshot = vi.fn()

      createNativeMeasurer().start(vi.fn(), undefined, snapshot)
      await vi.advanceTimersByTimeAsync(0)

      expect(snapshot).toHaveBeenCalledWith(reportOf(500), undefined, expect.any(Function))
    })

    test('a snapshot at the revision the start already applied is ignored', async () => {
      window.__LAYOUT_START__ = deliveryOf(2, reportOf(390))
      layout.getSnapshot = vi.fn(() => Promise.resolve(deliveryOf(2, reportOf(500))))
      const snapshot = vi.fn()

      createNativeMeasurer().start(vi.fn(), undefined, snapshot)
      await vi.advanceTimersByTimeAsync(0)

      expect(snapshot).toHaveBeenCalledTimes(1)
      expect(snapshot).toHaveBeenCalledWith(reportOf(390), undefined, expect.any(Function))
    })

    test.each([
      ['null', null],
      ['a string', 'snapshot'],
      ['a missing revision', { snapshot: reportOf(500) }],
      ['an infinite revision', deliveryOf(Infinity, reportOf(500))],
      ['an invalid report', deliveryOf(4, { width: -1, insets: reportOf().insets })]
    ])(
      'a read resolving with %s is ignored and the fallback stays armed',
      async (_label, payload) => {
        layout.getSnapshot = vi.fn(() => Promise.resolve(payload))
        const report = vi.fn()
        const snapshot = vi.fn()
        const chip = vi.fn()

        createNativeMeasurer().start(report, chip, snapshot)
        await vi.advanceTimersByTimeAsync(0)

        expect(snapshot).not.toHaveBeenCalled()
        expect(chip).not.toHaveBeenCalled()
        await vi.advanceTimersByTimeAsync(1000)
        expect(web.start).toHaveBeenCalledWith(report)
      }
    )

    test('a read above the start revision applies after the start', async () => {
      window.__LAYOUT_START__ = deliveryOf(2, reportOf(390))
      layout.getSnapshot = vi.fn(() => Promise.resolve(deliveryOf(3, reportOf(500))))
      const snapshot = vi.fn()

      createNativeMeasurer().start(vi.fn(), undefined, snapshot)
      await vi.advanceTimersByTimeAsync(0)

      expect(snapshot.mock.calls.map(([measurement]) => measurement.width)).toEqual([390, 500])
    })

    test('a read below the start revision is ignored', async () => {
      window.__LAYOUT_START__ = deliveryOf(5, reportOf(390))
      layout.getSnapshot = vi.fn(() => Promise.resolve(deliveryOf(4, reportOf(500))))
      const snapshot = vi.fn()

      createNativeMeasurer().start(vi.fn(), undefined, snapshot)
      await vi.advanceTimersByTimeAsync(0)

      expect(snapshot).toHaveBeenCalledTimes(1)
    })

    test('a rejected read leaves the fallback armed without throwing', async () => {
      layout.getSnapshot = vi.fn(() => Promise.reject(new Error('no plugin')))
      const report = vi.fn()
      const snapshot = vi.fn()

      createNativeMeasurer().start(report, undefined, snapshot)
      await vi.advanceTimersByTimeAsync(1000)

      expect(web.start).toHaveBeenCalledWith(report)
    })
  })

  describe('silence fallback', () => {
    test('falls back to the web measurer after 1s of silence', () => {
      const report = vi.fn()
      const snapshot = vi.fn()

      createNativeMeasurer().start(report, undefined, snapshot)
      vi.advanceTimersByTime(999)
      expect(web.start).not.toHaveBeenCalled()
      vi.advanceTimersByTime(1)

      expect(web.start).toHaveBeenCalledWith(report)
    })

    test("the plugin's first valid delivery before the deadline cancels the fallback", () => {
      const snapshot = vi.fn()
      createNativeMeasurer().start(vi.fn(), undefined, snapshot)

      layout.listener(deliveryOf(1, reportOf(500)))
      vi.advanceTimersByTime(5000)

      expect(web.start).not.toHaveBeenCalled()
      expect(snapshot).toHaveBeenCalledWith(reportOf(500), undefined, expect.any(Function))
    })

    test("the plugin's first valid delivery after the fallback started stops the fallback", () => {
      const snapshot = vi.fn()
      createNativeMeasurer().start(vi.fn(), undefined, snapshot)
      vi.advanceTimersByTime(1000)

      layout.listener(deliveryOf(1, reportOf(500)))

      expect(web.stop).toHaveBeenCalledTimes(1)
      expect(snapshot).toHaveBeenCalledWith(reportOf(500), undefined, expect.any(Function))
    })

    test.each([
      ['an infinite revision', deliveryOf(Infinity, reportOf(500))],
      ['a missing snapshot', { revision: 1 }],
      [
        'a malformed inset',
        deliveryOf(1, reportOf(500, { top: 0, right: 0, bottom: 'x', left: 0 }))
      ],
      ['undefined', undefined]
    ])('a plugin event with %s is ignored while a later valid one applies', (_label, event) => {
      const snapshot = vi.fn()
      const chip = vi.fn()
      createNativeMeasurer().start(vi.fn(), chip, snapshot)

      layout.listener(event)
      expect(snapshot).not.toHaveBeenCalled()
      expect(chip).not.toHaveBeenCalled()
      layout.listener(deliveryOf(1, reportOf(500)))

      expect(snapshot).toHaveBeenCalledTimes(1)
      expect(snapshot).toHaveBeenCalledWith(reportOf(500), undefined, expect.any(Function))
    })

    test('a malformed delivery is ignored and leaves the fallback armed', () => {
      const snapshot = vi.fn()
      createNativeMeasurer().start(vi.fn(), undefined, snapshot)

      layout.listener(deliveryOf(1, { width: 0 }))
      layout.listener(null)
      layout.listener('layout')

      expect(snapshot).not.toHaveBeenCalled()
      vi.advanceTimersByTime(1000)
      expect(web.start).toHaveBeenCalledTimes(1)
    })
  })

  describe('revision gating', () => {
    test('a revision above the applied one is applied', () => {
      const snapshot = vi.fn()
      createNativeMeasurer().start(vi.fn(), undefined, snapshot)

      layout.listener(deliveryOf(1, reportOf(500)))
      layout.listener(deliveryOf(2, reportOf(600)))

      expect(snapshot).toHaveBeenLastCalledWith(reportOf(600), undefined, expect.any(Function))
      expect(snapshot).toHaveBeenCalledTimes(2)
    })

    test('a stale revision is ignored', () => {
      const snapshot = vi.fn()
      const chip = vi.fn()
      createNativeMeasurer().start(vi.fn(), chip, snapshot)
      layout.listener(deliveryOf(5, reportOf(500)))

      layout.listener(deliveryOf(3, reportOf(700)))

      expect(snapshot).toHaveBeenCalledTimes(1)
      expect(chip).toHaveBeenCalledTimes(1)
    })

    test('a repeat of the applied revision is ignored', () => {
      const snapshot = vi.fn()
      createNativeMeasurer().start(vi.fn(), undefined, snapshot)
      layout.listener(deliveryOf(5, reportOf(500)))

      layout.listener(deliveryOf(5, reportOf(700)))

      expect(snapshot).toHaveBeenCalledTimes(1)
    })

    test('a stale delivery announces no paint', () => {
      const snapshot = applyingSink()
      const measurer = createNativeMeasurer()
      measurer.start(vi.fn(), undefined, snapshot)
      measurer.openPaintGate()
      layout.listener(deliveryOf(5, reportOf(500)))
      runFrames()
      layout.didPaint.mockClear()

      layout.listener(deliveryOf(4, reportOf(700)))
      runFrames()

      expect(layout.didPaint).not.toHaveBeenCalled()
    })

    test('after stop and start the revision counter begins again', () => {
      const snapshot = vi.fn()
      const measurer = createNativeMeasurer()
      measurer.start(vi.fn(), undefined, snapshot)
      layout.listener(deliveryOf(5, reportOf(500)))
      measurer.stop()

      measurer.start(vi.fn(), undefined, snapshot)
      layout.listener(deliveryOf(1, reportOf(600)))

      expect(snapshot).toHaveBeenLastCalledWith(reportOf(600), undefined, expect.any(Function))
    })
  })

  describe('cause and chip', () => {
    test('a rotation cause is passed through', () => {
      const snapshot = vi.fn()
      createNativeMeasurer().start(vi.fn(), undefined, snapshot)

      layout.listener(deliveryOf(1, reportOf(700), { cause: 'rotation' }))

      expect(snapshot).toHaveBeenCalledWith(reportOf(700), 'rotation', expect.any(Function))
    })

    test.each([['layout'], ['resize']])('a cause of %s is treated as no cause', (cause) => {
      const snapshot = vi.fn()
      createNativeMeasurer().start(vi.fn(), undefined, snapshot)

      layout.listener(deliveryOf(1, reportOf(700), { cause }))

      expect(snapshot).toHaveBeenCalledWith(reportOf(700), undefined, expect.any(Function))
    })

    test('a delivery reports the chip with its duration, then the measurement without the chip', () => {
      const snapshot = vi.fn()
      const chip = vi.fn()
      createNativeMeasurer().start(vi.fn(), chip, snapshot)

      layout.listener(deliveryOf(1, { ...reportOf(500), status_chip: CHIP }, { duration: 0.3 }))

      expect(snapshot).toHaveBeenCalledWith(reportOf(500), undefined, expect.any(Function))
      expect(chip).toHaveBeenCalledWith(CHIP, 0.3)
      expect(chip.mock.invocationCallOrder[0]).toBeLessThan(snapshot.mock.invocationCallOrder[0])
    })

    test.each([
      ['zero', 0],
      ['negative', -0.3],
      ['NaN', NaN],
      ['a string', '0.3'],
      ['absent', undefined]
    ])('a duration that is %s becomes 0', (_label, duration) => {
      const snapshot = vi.fn()
      const chip = vi.fn()
      createNativeMeasurer().start(vi.fn(), chip, snapshot)

      layout.listener(deliveryOf(1, { ...reportOf(500), status_chip: CHIP }, { duration }))

      expect(chip).toHaveBeenCalledWith(CHIP, 0)
    })

    test('a snapshot with no chip sends null', () => {
      const snapshot = vi.fn()
      const chip = vi.fn()
      createNativeMeasurer().start(vi.fn(), chip, snapshot)

      layout.listener(deliveryOf(1, reportOf(500), { duration: 0.2 }))

      expect(chip).toHaveBeenCalledWith(null, 0.2)
    })

    test('a snapshot with a malformed chip sends null', () => {
      const snapshot = vi.fn()
      const chip = vi.fn()
      createNativeMeasurer().start(vi.fn(), chip, snapshot)

      layout.listener(deliveryOf(1, { ...reportOf(500), status_chip: { ...CHIP, height: 0 } }))

      expect(chip).toHaveBeenCalledWith(null, 0)
    })

    test('a delivery tolerates a missing chip callback', () => {
      const snapshot = vi.fn()
      createNativeMeasurer().start(vi.fn(), undefined, snapshot)

      expect(() =>
        layout.listener(deliveryOf(1, { ...reportOf(500), status_chip: CHIP }))
      ).not.toThrow()
      expect(snapshot).toHaveBeenCalledWith(reportOf(500), undefined, expect.any(Function))
    })
  })

  describe('paint announcements', () => {
    test('didPaint is not sent until the next animation frame', () => {
      const snapshot = applyingSink()
      createNativeMeasurer().start(vi.fn(), undefined, snapshot)

      layout.listener(deliveryOf(3, reportOf(500)))

      expect(layout.didPaint).not.toHaveBeenCalled()
    })

    test('didPaint is sent with the applied revision on the next frame', () => {
      const snapshot = applyingSink()
      const measurer = createNativeMeasurer()
      measurer.start(vi.fn(), undefined, snapshot)
      measurer.openPaintGate()

      layout.listener(deliveryOf(3, reportOf(500)))
      runFrames()

      expect(layout.didPaint).toHaveBeenCalledTimes(1)
      expect(layout.didPaint).toHaveBeenCalledWith({ revision: 3 })
    })

    test('each apply announces its own revision', () => {
      const snapshot = applyingSink()
      const measurer = createNativeMeasurer()
      measurer.start(vi.fn(), undefined, snapshot)
      measurer.openPaintGate()

      layout.listener(deliveryOf(3, reportOf(500)))
      runFrames()
      layout.listener(deliveryOf(4, reportOf(600)))
      runFrames()

      expect(layout.didPaint.mock.calls).toEqual([[{ revision: 3 }], [{ revision: 4 }]])
    })

    test('the starting snapshot announces its paint', () => {
      const snapshot = applyingSink()
      window.__LAYOUT_START__ = deliveryOf(2, reportOf(390))
      const measurer = createNativeMeasurer()

      measurer.start(vi.fn(), undefined, snapshot)
      measurer.openPaintGate()
      runFrames()

      expect(layout.didPaint).toHaveBeenCalledWith({ revision: 2 })
    })

    test('paint is announced only when the sink invokes on_applied', () => {
      const snapshot = vi.fn()
      const measurer = createNativeMeasurer()
      measurer.start(vi.fn(), undefined, snapshot)
      measurer.openPaintGate()
      layout.listener(deliveryOf(3, reportOf(500)))
      runFrames()
      expect(layout.didPaint).not.toHaveBeenCalled()

      snapshot.mock.lastCall[2]()
      runFrames()

      expect(layout.didPaint).toHaveBeenCalledWith({ revision: 3 })
    })

    test('the on_measure sink never receives a native delivery', () => {
      const report = vi.fn()
      createNativeMeasurer().start(report, undefined, vi.fn())

      layout.listener(deliveryOf(3, reportOf(500)))

      expect(report).not.toHaveBeenCalled()
    })

    test('stop cancels frames still pending', () => {
      const snapshot = applyingSink()
      const measurer = createNativeMeasurer()
      measurer.start(vi.fn(), undefined, snapshot)
      measurer.openPaintGate()
      layout.listener(deliveryOf(3, reportOf(500)))

      measurer.stop()
      runFrames()

      expect(layout.didPaint).not.toHaveBeenCalled()
    })
  })

  describe('first-paint gate', () => {
    test('applies send no didPaint while the gate is closed', () => {
      const measurer = createNativeMeasurer()
      measurer.start(vi.fn(), undefined, applyingSink())

      layout.listener(deliveryOf(3, reportOf(500)))
      layout.listener(deliveryOf(4, reportOf(600)))
      runFrames()

      expect(layout.didPaint).not.toHaveBeenCalled()
    })

    test('opening sends one didPaint for the highest applied revision on the next frame', () => {
      const measurer = createNativeMeasurer()
      measurer.start(vi.fn(), undefined, applyingSink())
      layout.listener(deliveryOf(3, reportOf(500)))
      layout.listener(deliveryOf(5, reportOf(600)))
      layout.listener(deliveryOf(4, reportOf(700)))

      measurer.openPaintGate()
      expect(layout.didPaint).not.toHaveBeenCalled()
      runFrames()

      expect(layout.didPaint.mock.calls).toEqual([[{ revision: 5 }]])
    })

    test('opening with nothing held sends nothing', () => {
      const measurer = createNativeMeasurer()
      measurer.start(vi.fn(), undefined, applyingSink())

      measurer.openPaintGate()
      runFrames()

      expect(layout.didPaint).not.toHaveBeenCalled()
    })

    test('after opening, each apply announces its own revision', () => {
      const measurer = createNativeMeasurer()
      measurer.start(vi.fn(), undefined, applyingSink())
      layout.listener(deliveryOf(3, reportOf(500)))
      measurer.openPaintGate()
      runFrames()

      layout.listener(deliveryOf(4, reportOf(600)))
      runFrames()

      expect(layout.didPaint.mock.calls).toEqual([[{ revision: 3 }], [{ revision: 4 }]])
    })

    test('opening twice announces the held revision once', () => {
      const measurer = createNativeMeasurer()
      measurer.start(vi.fn(), undefined, applyingSink())
      layout.listener(deliveryOf(3, reportOf(500)))

      measurer.openPaintGate()
      measurer.openPaintGate()
      runFrames()

      expect(layout.didPaint.mock.calls).toEqual([[{ revision: 3 }]])
    })

    test('stop cancels the pending gate frame', () => {
      const measurer = createNativeMeasurer()
      measurer.start(vi.fn(), undefined, applyingSink())
      layout.listener(deliveryOf(3, reportOf(500)))
      measurer.openPaintGate()

      measurer.stop()
      runFrames()

      expect(layout.didPaint).not.toHaveBeenCalled()
    })
  })

  describe('stop', () => {
    test('before the deadline cancels the fallback and unlistens', () => {
      const snapshot = vi.fn()
      const measurer = createNativeMeasurer()
      measurer.start(vi.fn(), undefined, snapshot)

      measurer.stop()
      vi.advanceTimersByTime(5000)

      expect(web.start).not.toHaveBeenCalled()
      expect(layout.unlisten).toHaveBeenCalledTimes(1)
    })

    test('while falling back stops the web measurer', () => {
      const snapshot = vi.fn()
      const measurer = createNativeMeasurer()
      measurer.start(vi.fn(), undefined, snapshot)
      vi.advanceTimersByTime(1000)

      measurer.stop()

      expect(web.stop).toHaveBeenCalledTimes(1)
    })

    test('nothing is reported after stop', () => {
      const snapshot = vi.fn()
      const chip = vi.fn()
      const measurer = createNativeMeasurer()
      measurer.start(vi.fn(), chip, snapshot)
      const listener = layout.listener
      measurer.stop()

      listener(deliveryOf(1, { ...reportOf(500), status_chip: CHIP }))

      expect(snapshot).not.toHaveBeenCalled()
      expect(chip).not.toHaveBeenCalled()
    })

    test('a snapshot read resolving after stop reports nothing', async () => {
      let resolve
      layout.getSnapshot = vi.fn(
        () =>
          new Promise((done) => {
            resolve = done
          })
      )
      const snapshot = vi.fn()
      const measurer = createNativeMeasurer()
      measurer.start(vi.fn(), undefined, snapshot)
      measurer.stop()

      resolve(deliveryOf(1, reportOf(500)))
      await vi.advanceTimersByTimeAsync(0)

      expect(snapshot).not.toHaveBeenCalled()
    })
  })
})
