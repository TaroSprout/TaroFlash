import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { measurementOf } from '@tests/helpers/layout-measurement'

let frames
let next_frame_id
let mod
let sentinel
let createWebMeasurer
let createNativeMeasurer
let native_sentinel
let runtime

function runFrames() {
  const queued = [...frames.values()]
  frames.clear()
  queued.forEach((callback) => callback())
}

function fakeMeasurer() {
  const measurer = {
    report: undefined,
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
  sentinel = { start: vi.fn(), stop: vi.fn() }
  createWebMeasurer = vi.fn(() => sentinel)
  native_sentinel = { start: vi.fn(), stop: vi.fn() }
  createNativeMeasurer = vi.fn(() => native_sentinel)
  runtime = vi.fn(() => 'browser')
  vi.doMock('@/layout-context/measurers/web', () => ({ createWebMeasurer }))
  vi.doMock('@/layout-context/measurers/native', () => ({ createNativeMeasurer }))
  vi.doMock('@/platform/runtime', () => ({ runtime }))
  mod = await import('@/layout-context/context')
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.doUnmock('@/layout-context/measurers/web')
  vi.doUnmock('@/layout-context/measurers/native')
  vi.doUnmock('@/platform/runtime')
})

describe('layout context', () => {
  test('useLayoutContext throws before the context is created', () => {
    expect(() => mod.useLayoutContext()).toThrow(
      'useLayoutContext: createLayoutContext has not run'
    )
  })

  test('useViewport throws before the context is created', () => {
    expect(() => mod.useViewport()).toThrow('useViewport: createLayoutContext has not run')
  })

  test('the viewport is null before the first measurement, then the measured size', () => {
    const measurer = fakeMeasurer()
    mod.createLayoutContext(measurer)
    const viewport = mod.useViewport()
    expect(viewport.value).toBeNull()

    measurer.report(measurementOf(800, {}, { viewport_height: 600 }))
    runFrames()

    expect(viewport.value).toEqual({ width: 800, height: 600 })
  })

  test('an existing viewport ref follows later width and height changes under the same answer', () => {
    const measurer = fakeMeasurer()
    mod.createLayoutContext(measurer)
    const viewport = mod.useViewport()
    const { answer } = mod.useLayoutContext()

    measurer.report(measurementOf(1400, {}, { viewport_height: 900 }))
    runFrames()
    const first_answer = answer.value

    measurer.report(measurementOf(1500, {}, { viewport_height: 900 }))
    runFrames()
    expect(answer.value).toBe(first_answer)
    expect(viewport.value).toEqual({ width: 1500, height: 900 })

    measurer.report(measurementOf(1500, {}, { viewport_height: 700 }))
    runFrames()
    expect(answer.value).toBe(first_answer)
    expect(viewport.value).toEqual({ width: 1500, height: 700 })
  })

  test('safe insets are null before the context is created', () => {
    expect(mod.useSafeInsets().value).toBeNull()
  })

  test('safe insets are null before the first measurement, then the measured insets', () => {
    const measurer = fakeMeasurer()
    mod.createLayoutContext(measurer)
    const insets = mod.useSafeInsets()
    expect(insets.value).toBeNull()

    measurer.report(measurementOf(390, { top: 47, bottom: 34 }, { viewport_height: 844 }))
    runFrames()

    expect(insets.value).toEqual({ top: 47, right: 0, bottom: 34, left: 0 })
  })

  test('safe insets follow a later inset change under the same answer', () => {
    const measurer = fakeMeasurer()
    mod.createLayoutContext(measurer)
    const insets = mod.useSafeInsets()

    measurer.report(measurementOf(390, { bottom: 34 }, { viewport_height: 844 }))
    runFrames()
    measurer.report(measurementOf(390, { bottom: 20 }, { viewport_height: 844 }))
    runFrames()

    expect(insets.value.bottom).toBe(20)
  })

  test('the dock lane is null before the context is created', () => {
    expect(mod.useDockLane().value).toBeNull()
  })

  test('the dock lane follows the answer once measured', () => {
    const measurer = fakeMeasurer()
    mod.createLayoutContext(measurer)
    const lane = mod.useDockLane()
    expect(lane.value).toBeNull()

    measurer.report(measurementOf(466, { right: 84, bottom: 34 }, { viewport_height: 844 }))
    runFrames()
    expect(lane.value).toBe('os')

    measurer.report(measurementOf(390, { top: 47, bottom: 34 }, { viewport_height: 844 }))
    runFrames()
    expect(lane.value).toBe('none')
  })

  test('the answer is null before any report', () => {
    mod.createLayoutContext(fakeMeasurer())

    expect(mod.useLayoutContext().answer.value).toBeNull()
  })

  test('starts the measurer on create', () => {
    const measurer = fakeMeasurer()

    mod.createLayoutContext(measurer)

    expect(measurer.start).toHaveBeenCalledTimes(1)
  })

  test('a snapshot through the sink is applied at once without a frame', () => {
    const measurer = fakeMeasurer()
    mod.createLayoutContext(measurer)
    measurer.report(measurementOf(300))
    const on_applied = vi.fn()

    measurer.snapshot(measurementOf(1400), undefined, on_applied)

    expect(mod.useLayoutContext().answer.value.layout_mode).toBe('side-dock')
    expect(on_applied).toHaveBeenCalledTimes(1)
    expect(frames.size).toBe(0)
  })

  test('re-creating stops the previous measurer only', () => {
    const first = fakeMeasurer()
    const second = fakeMeasurer()
    mod.createLayoutContext(first)

    mod.createLayoutContext(second)

    expect(first.stop).toHaveBeenCalledTimes(1)
    expect(second.stop).not.toHaveBeenCalled()
  })

  test('re-creating cancels a pending frame so the old report never lands', () => {
    const first = fakeMeasurer()
    mod.createLayoutContext(first)
    first.report(measurementOf(300))
    first.report(measurementOf(1400))
    const old_answer = mod.useLayoutContext().answer

    mod.createLayoutContext(fakeMeasurer())
    runFrames()

    expect(cancelAnimationFrame).toHaveBeenCalledTimes(1)
    expect(old_answer.value.layout_mode).toBe('bottom-dock')
  })

  test('re-creating gives a fresh answer that is null until its measurer reports', () => {
    const first = fakeMeasurer()
    mod.createLayoutContext(first)
    first.report(measurementOf(800))

    const second = fakeMeasurer()
    mod.createLayoutContext(second)

    expect(mod.useLayoutContext().answer.value).toBeNull()
    second.report(measurementOf(1400))
    expect(mod.useLayoutContext().answer.value.layout_mode).toBe('side-dock')
  })

  test('a later report with an equal answer keeps the same answer object', () => {
    const measurer = fakeMeasurer()
    mod.createLayoutContext(measurer)
    const { answer } = mod.useLayoutContext()
    measurer.report(measurementOf(800))
    const first = answer.value

    measurer.report(measurementOf(900))
    runFrames()

    expect(answer.value).toBe(first)
  })

  test('pickMeasurer returns the web measurer', () => {
    expect(mod.pickMeasurer()).toBe(sentinel)
    expect(createWebMeasurer).toHaveBeenCalledTimes(1)
    expect(createNativeMeasurer).not.toHaveBeenCalled()
  })

  test('pickMeasurer returns the native measurer when the runtime is the app', () => {
    runtime.mockReturnValue('app')

    expect(mod.pickMeasurer()).toBe(native_sentinel)
    expect(createWebMeasurer).not.toHaveBeenCalled()
  })

  test('the status chip is null before any report', () => {
    mod.createLayoutContext(fakeMeasurer())

    expect(mod.useLayoutContext().status_chip.value).toBeNull()
  })

  test('the measurer is handed a chip callback that updates the status chip', () => {
    const measurer = fakeMeasurer()
    mod.createLayoutContext(measurer)
    const chip = { x: 100, y: 10, width: 120, height: 36 }

    measurer.chip(chip, 0)

    expect(mod.useLayoutContext().status_chip.value).toEqual(chip)
  })

  test('the chip lands at once, with no frame to wait for', () => {
    const measurer = fakeMeasurer()
    mod.createLayoutContext(measurer)

    measurer.chip({ x: 1, y: 1, width: 10, height: 10 }, 0)

    expect(frames.size).toBe(0)
    expect(mod.useLayoutContext().status_chip.value).toEqual({ x: 1, y: 1, width: 10, height: 10 })
  })

  test('a null chip clears the status chip', () => {
    const measurer = fakeMeasurer()
    mod.createLayoutContext(measurer)
    measurer.chip({ x: 1, y: 1, width: 10, height: 10 }, 0.2)

    measurer.chip(null, 0.2)

    expect(mod.useLayoutContext().status_chip.value).toBeNull()
  })

  test('an unchanged chip keeps the same object', () => {
    const measurer = fakeMeasurer()
    mod.createLayoutContext(measurer)
    measurer.chip({ x: 1, y: 1, width: 10, height: 10, axis_x: 5 }, 0)
    const first = mod.useLayoutContext().status_chip.value

    measurer.chip({ x: 1, y: 1, width: 10, height: 10, axis_x: 5 }, 0.3)

    expect(mod.useLayoutContext().status_chip.value).toBe(first)
  })

  test('a chip that differs in any field replaces the previous one', () => {
    const measurer = fakeMeasurer()
    mod.createLayoutContext(measurer)
    measurer.chip({ x: 1, y: 1, width: 10, height: 10, axis_x: 5 }, 0)
    const first = mod.useLayoutContext().status_chip.value

    measurer.chip({ x: 1, y: 1, width: 10, height: 10, axis_x: 6 }, 0)

    expect(mod.useLayoutContext().status_chip.value).not.toBe(first)
    expect(mod.useLayoutContext().status_chip.value.axis_x).toBe(6)
  })

  test('re-creating gives a fresh status chip that starts null', () => {
    const first = fakeMeasurer()
    mod.createLayoutContext(first)
    first.chip({ x: 1, y: 1, width: 10, height: 10 }, 0)

    mod.createLayoutContext(fakeMeasurer())

    expect(mod.useLayoutContext().status_chip.value).toBeNull()
  })

  test('openPaintGate does nothing before a context exists', () => {
    expect(() => mod.openPaintGate()).not.toThrow()
  })

  test('openPaintGate does nothing on the web measurer', () => {
    mod.createLayoutContext(mod.pickMeasurer())

    expect(() => mod.openPaintGate()).not.toThrow()
    expect(createNativeMeasurer).not.toHaveBeenCalled()
  })

  test('openPaintGate opens the native measurer gate when it is active', () => {
    runtime.mockReturnValue('app')
    native_sentinel.openPaintGate = vi.fn()
    mod.createLayoutContext(mod.pickMeasurer())

    mod.openPaintGate()

    expect(native_sentinel.openPaintGate).toHaveBeenCalledTimes(1)
  })
})

describe('openPaintGateAfterFirstRender', () => {
  function deferred() {
    const handle = {}
    handle.promise = new Promise((resolve, reject) => {
      handle.resolve = resolve
      handle.reject = reject
    })
    return handle
  }

  function routerOf(ready) {
    return { isReady: vi.fn(() => ready.promise) }
  }

  function frameRequested() {
    return vi.waitFor(() => expect(frames.size).toBe(1))
  }

  function activeNative() {
    runtime.mockReturnValue('app')
    native_sentinel.openPaintGate = vi.fn()
    mod.createLayoutContext(mod.pickMeasurer())
  }

  test('the gate stays closed until the router is ready', async () => {
    activeNative()
    const ready = deferred()
    const router = routerOf(ready)

    const done = mod.openPaintGateAfterFirstRender(router)
    await vi.waitFor(() => expect(router.isReady).toHaveBeenCalledTimes(1))
    runFrames()

    expect(requestAnimationFrame).not.toHaveBeenCalled()
    expect(native_sentinel.openPaintGate).not.toHaveBeenCalled()

    ready.resolve()
    await frameRequested()
    runFrames()
    await done

    expect(native_sentinel.openPaintGate).toHaveBeenCalledTimes(1)
  })

  test('once the router is ready the gate still waits for an animation frame', async () => {
    activeNative()
    const ready = deferred()

    const done = mod.openPaintGateAfterFirstRender(routerOf(ready))
    ready.resolve()
    await frameRequested()

    expect(native_sentinel.openPaintGate).not.toHaveBeenCalled()

    runFrames()
    await done

    expect(native_sentinel.openPaintGate).toHaveBeenCalledTimes(1)
  })

  test('the frame is not requested at the call, only once the router is ready', async () => {
    activeNative()
    const ready = deferred()

    const done = mod.openPaintGateAfterFirstRender(routerOf(ready))

    expect(requestAnimationFrame).not.toHaveBeenCalled()

    ready.resolve()
    await frameRequested()
    runFrames()
    await done
  })

  test('the gate still opens when the router readiness rejects', async () => {
    activeNative()
    const ready = deferred()

    const done = mod.openPaintGateAfterFirstRender(routerOf(ready))
    ready.reject(new Error('navigation failed'))
    await frameRequested()
    runFrames()

    await expect(done).resolves.toBeUndefined()
    expect(native_sentinel.openPaintGate).toHaveBeenCalledTimes(1)
  })

  test('without a router the gate opens after the first frame', async () => {
    activeNative()

    const done = mod.openPaintGateAfterFirstRender()
    await frameRequested()

    expect(native_sentinel.openPaintGate).not.toHaveBeenCalled()

    runFrames()
    await done

    expect(native_sentinel.openPaintGate).toHaveBeenCalledTimes(1)
  })

  test('the gate opens exactly once', async () => {
    activeNative()
    const ready = deferred()

    const done = mod.openPaintGateAfterFirstRender(routerOf(ready))
    ready.resolve()
    await frameRequested()
    runFrames()
    await done
    runFrames()

    expect(frames.size).toBe(0)
    expect(native_sentinel.openPaintGate).toHaveBeenCalledTimes(1)
    expect(requestAnimationFrame).toHaveBeenCalledTimes(1)
  })

  test('with no context it still resolves without throwing', async () => {
    const ready = deferred()

    const done = mod.openPaintGateAfterFirstRender(routerOf(ready))
    ready.resolve()
    await frameRequested()
    runFrames()

    await expect(done).resolves.toBeUndefined()
  })

  test('with the web measurer it resolves and never builds a native one', async () => {
    mod.createLayoutContext(mod.pickMeasurer())
    const ready = deferred()

    const done = mod.openPaintGateAfterFirstRender(routerOf(ready))
    ready.resolve()
    await frameRequested()
    runFrames()

    await expect(done).resolves.toBeUndefined()
    expect(createNativeMeasurer).not.toHaveBeenCalled()
  })
})
