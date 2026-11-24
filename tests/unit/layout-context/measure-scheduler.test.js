import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { createMeasureScheduler } from '@/layout-context/measure-scheduler'
import { measurementOf } from '@tests/helpers/layout-measurement'

let frames
let next_frame_id
let on_apply
let cancels

function makeScheduler() {
  const scheduler = createMeasureScheduler(on_apply)
  cancels.push(scheduler.cancel)
  return scheduler
}

function runFrames() {
  const queued = [...frames.values()]
  frames.clear()
  queued.forEach((callback) => callback())
}

function applied() {
  return on_apply.mock.lastCall?.[1]
}

beforeEach(() => {
  frames = new Map()
  next_frame_id = 1
  on_apply = vi.fn()
  cancels = []
  vi.stubGlobal('innerWidth', 1024)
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
})

afterEach(() => {
  cancels.forEach((cancel) => cancel())
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('createMeasureScheduler', () => {
  test('the first report is applied immediately without a frame', () => {
    const { onMeasure } = makeScheduler()

    onMeasure(measurementOf(800))

    expect(applied().layout_mode).toBe('side-dock')
    expect(requestAnimationFrame).not.toHaveBeenCalled()
  })

  test('a later report waits for an animation frame', () => {
    const { onMeasure } = makeScheduler()
    onMeasure(measurementOf(300))

    onMeasure(measurementOf(1400))

    expect(applied().layout_mode).toBe('bottom-dock')
    runFrames()
    expect(applied().layout_mode).toBe('side-dock')
  })

  test('reports within one frame schedule one frame and the last wins', () => {
    const { onMeasure } = makeScheduler()
    onMeasure(measurementOf(800))

    onMeasure(measurementOf(1400))
    onMeasure(measurementOf(1500))
    onMeasure(measurementOf(300))

    expect(requestAnimationFrame).toHaveBeenCalledTimes(1)
    runFrames()
    expect(applied().layout_mode).toBe('bottom-dock')
    expect(on_apply).toHaveBeenCalledTimes(2)
  })

  test('a report after a flushed frame schedules a new frame', () => {
    const { onMeasure } = makeScheduler()
    onMeasure(measurementOf(800))
    onMeasure(measurementOf(1400))
    runFrames()

    onMeasure(measurementOf(300))

    expect(requestAnimationFrame).toHaveBeenCalledTimes(2)
    runFrames()
    expect(applied().layout_mode).toBe('bottom-dock')
  })

  test('on_apply receives the measurement, its framed answer and the cause', () => {
    const { onMeasure } = makeScheduler()
    const first = measurementOf(300)
    const second = measurementOf(1400)

    onMeasure(first)
    onMeasure(second, 'rotation')
    window.dispatchEvent(new Event('resize'))

    expect(on_apply).toHaveBeenNthCalledWith(
      1,
      first,
      expect.objectContaining({ layout_mode: 'bottom-dock' }),
      undefined
    )
    expect(on_apply).toHaveBeenNthCalledWith(
      2,
      second,
      expect.objectContaining({ layout_mode: 'side-dock' }),
      'rotation'
    )
  })

  test('every report that is applied reaches on_apply, even with an unchanged answer', () => {
    const { onMeasure } = makeScheduler()
    onMeasure(measurementOf(800))

    onMeasure(measurementOf(900))
    runFrames()

    expect(on_apply).toHaveBeenCalledTimes(2)
  })

  test('cancel drops a pending frame so its report never lands', () => {
    const { onMeasure, cancel } = makeScheduler()
    onMeasure(measurementOf(800))
    onMeasure(measurementOf(1400))

    cancel()
    runFrames()

    expect(cancelAnimationFrame).toHaveBeenCalledTimes(1)
    expect(applied().layout_mode).toBe('side-dock')
  })

  test('cancel with nothing pending cancels no frame', () => {
    const { onMeasure, cancel } = makeScheduler()
    onMeasure(measurementOf(800))

    cancel()

    expect(cancelAnimationFrame).not.toHaveBeenCalled()
  })

  test('a report after cancel schedules a fresh frame', () => {
    const { onMeasure, cancel } = makeScheduler()
    onMeasure(measurementOf(800))
    onMeasure(measurementOf(1400))
    cancel()

    onMeasure(measurementOf(300))
    runFrames()

    expect(applied().layout_mode).toBe('bottom-dock')
  })

  test('the first report applies at once even when tagged as a rotation', () => {
    const { onMeasure } = makeScheduler()

    onMeasure(measurementOf(800), 'rotation')

    expect(applied().layout_mode).toBe('side-dock')
    expect(requestAnimationFrame).not.toHaveBeenCalled()
  })

  test('a later rotation report holds until the next window resize', () => {
    const { onMeasure } = makeScheduler()
    onMeasure(measurementOf(300))

    onMeasure(measurementOf(1400), 'rotation')
    runFrames()

    expect(requestAnimationFrame).not.toHaveBeenCalled()
    expect(applied().layout_mode).toBe('bottom-dock')
    window.dispatchEvent(new Event('resize'))
    expect(applied().layout_mode).toBe('side-dock')
  })

  test('reports arriving during a hold replace the held one', () => {
    const { onMeasure } = makeScheduler()
    onMeasure(measurementOf(800))
    onMeasure(measurementOf(1400), 'rotation')

    onMeasure(measurementOf(1500))
    onMeasure(measurementOf(300))

    expect(requestAnimationFrame).not.toHaveBeenCalled()
    window.dispatchEvent(new Event('resize'))
    expect(applied().layout_mode).toBe('bottom-dock')
  })

  test('a report after the release schedules a frame again', () => {
    const { onMeasure } = makeScheduler()
    onMeasure(measurementOf(800))
    onMeasure(measurementOf(1400), 'rotation')
    window.dispatchEvent(new Event('resize'))

    onMeasure(measurementOf(300))

    expect(requestAnimationFrame).toHaveBeenCalledTimes(1)
    runFrames()
    expect(applied().layout_mode).toBe('bottom-dock')
  })

  test('a resize with nothing held changes nothing', () => {
    const { onMeasure } = makeScheduler()
    onMeasure(measurementOf(800))

    window.dispatchEvent(new Event('resize'))

    expect(on_apply).toHaveBeenCalledTimes(1)
  })

  test('a hold drops a pending frame so only the held report lands', () => {
    const { onMeasure } = makeScheduler()
    onMeasure(measurementOf(300))
    onMeasure(measurementOf(800))

    onMeasure(measurementOf(1400), 'rotation')
    runFrames()

    expect(cancelAnimationFrame).toHaveBeenCalledTimes(1)
    expect(applied().layout_mode).toBe('bottom-dock')
    window.dispatchEvent(new Event('resize'))
    expect(applied().layout_mode).toBe('side-dock')
  })

  test('a rotation report matching the page width applies at once without listening for resize', () => {
    vi.stubGlobal('innerWidth', 1400)
    const add = vi.spyOn(window, 'addEventListener')
    const { onMeasure } = makeScheduler()
    onMeasure(measurementOf(300))

    onMeasure(measurementOf(1400), 'rotation')

    expect(applied().layout_mode).toBe('side-dock')
    expect(add).not.toHaveBeenCalledWith('resize', expect.anything())
  })

  test('a rotation then a same-width report at the already-resized width leaves nothing held', () => {
    const { onMeasure } = makeScheduler()
    onMeasure(measurementOf(300))
    vi.stubGlobal('innerWidth', 1400)

    onMeasure(measurementOf(1400), 'rotation')
    onMeasure(measurementOf(1400))
    runFrames()

    expect(applied().layout_mode).toBe('side-dock')
    onMeasure(measurementOf(300))
    runFrames()
    expect(applied().layout_mode).toBe('bottom-dock')
  })

  test('a non-rotation report matching the page width releases a hold', () => {
    const { onMeasure } = makeScheduler()
    onMeasure(measurementOf(800))
    onMeasure(measurementOf(1400), 'rotation')
    vi.stubGlobal('innerWidth', 300)

    onMeasure(measurementOf(300))

    expect(applied().layout_mode).toBe('bottom-dock')
    onMeasure(measurementOf(1400))
    expect(requestAnimationFrame).toHaveBeenCalledTimes(1)
  })

  test('cancel removes the resize listener so a held report never lands', () => {
    const { onMeasure, cancel } = makeScheduler()
    onMeasure(measurementOf(800))
    onMeasure(measurementOf(1400), 'rotation')

    cancel()
    window.dispatchEvent(new Event('resize'))

    expect(applied().layout_mode).toBe('side-dock')
  })
})

describe('onSnapshot', () => {
  test('applies at once without a frame and calls on_applied', () => {
    const { onSnapshot } = makeScheduler()
    const on_applied = vi.fn()

    onSnapshot(measurementOf(800), undefined, on_applied)

    expect(applied().layout_mode).toBe('side-dock')
    expect(requestAnimationFrame).not.toHaveBeenCalled()
    expect(on_applied).toHaveBeenCalledTimes(1)
  })

  test('on_applied fires after on_apply', () => {
    const order = []
    on_apply.mockImplementation(() => order.push('apply'))
    const { onSnapshot } = makeScheduler()

    onSnapshot(measurementOf(800), undefined, () => order.push('applied'))

    expect(order).toEqual(['apply', 'applied'])
  })

  test('a later non-rotation snapshot applies at once rather than batching', () => {
    const { onSnapshot } = makeScheduler()
    onSnapshot(measurementOf(300), undefined, vi.fn())

    onSnapshot(measurementOf(1400), undefined, vi.fn())

    expect(applied().layout_mode).toBe('side-dock')
    expect(requestAnimationFrame).not.toHaveBeenCalled()
  })

  test('a rotation snapshot is held until resize and announces when released', () => {
    const { onSnapshot } = makeScheduler()
    onSnapshot(measurementOf(300), undefined, vi.fn())
    const on_applied = vi.fn()

    onSnapshot(measurementOf(1400), 'rotation', on_applied)

    expect(applied().layout_mode).toBe('bottom-dock')
    expect(on_applied).not.toHaveBeenCalled()
    window.dispatchEvent(new Event('resize'))
    expect(applied().layout_mode).toBe('side-dock')
    expect(on_applied).toHaveBeenCalledTimes(1)
  })

  test('a rotation snapshot matching the page width applies and announces at once', () => {
    vi.stubGlobal('innerWidth', 1400)
    const { onSnapshot } = makeScheduler()
    onSnapshot(measurementOf(300), undefined, vi.fn())
    const on_applied = vi.fn()

    onSnapshot(measurementOf(1400), 'rotation', on_applied)

    expect(applied().layout_mode).toBe('side-dock')
    expect(on_applied).toHaveBeenCalledTimes(1)
  })

  test('an active hold also holds a non-rotation snapshot', () => {
    const { onSnapshot } = makeScheduler()
    onSnapshot(measurementOf(800), undefined, vi.fn())
    onSnapshot(measurementOf(1400), 'rotation', vi.fn())
    const on_applied = vi.fn()

    onSnapshot(measurementOf(300), undefined, on_applied)

    expect(applied().layout_mode).toBe('side-dock')
    expect(on_applied).not.toHaveBeenCalled()
    window.dispatchEvent(new Event('resize'))
    expect(applied().layout_mode).toBe('bottom-dock')
    expect(on_applied).toHaveBeenCalledTimes(1)
  })

  test('a held report superseded by a newer one never announces', () => {
    const { onSnapshot } = makeScheduler()
    onSnapshot(measurementOf(800), undefined, vi.fn())
    const superseded = vi.fn()
    const latest = vi.fn()
    onSnapshot(measurementOf(1400), 'rotation', superseded)

    onSnapshot(measurementOf(300), undefined, latest)
    window.dispatchEvent(new Event('resize'))

    expect(superseded).not.toHaveBeenCalled()
    expect(latest).toHaveBeenCalledTimes(1)
  })

  test('cancel drops a held report so it never announces', () => {
    const { onSnapshot, cancel } = makeScheduler()
    onSnapshot(measurementOf(800), undefined, vi.fn())
    const on_applied = vi.fn()
    onSnapshot(measurementOf(1400), 'rotation', on_applied)

    cancel()
    window.dispatchEvent(new Event('resize'))

    expect(applied().layout_mode).toBe('side-dock')
    expect(on_applied).not.toHaveBeenCalled()
  })

  test('cancels a pending batched web report', () => {
    const { onMeasure, onSnapshot } = makeScheduler()
    onMeasure(measurementOf(300))
    onMeasure(measurementOf(300))

    onSnapshot(measurementOf(1400), undefined, vi.fn())
    runFrames()

    expect(cancelAnimationFrame).toHaveBeenCalledTimes(1)
    expect(applied().layout_mode).toBe('side-dock')
    expect(on_apply).toHaveBeenCalledTimes(2)
  })

  test('after a snapshot a web report is batched rather than applied as the first', () => {
    const { onMeasure, onSnapshot } = makeScheduler()
    onSnapshot(measurementOf(300), undefined, vi.fn())

    onMeasure(measurementOf(1400))

    expect(applied().layout_mode).toBe('bottom-dock')
    runFrames()
    expect(applied().layout_mode).toBe('side-dock')
  })
})
