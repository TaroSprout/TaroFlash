import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { shallowRef, watch } from 'vue'
import { createMeasureScheduler } from '@/layout-context/measure-scheduler'
import { isSameAnswer } from '@/layout-context/frame-rule'

let frames
let next_frame_id
let answer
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

function measurementOf(width) {
  return { width, insets: { top: 0, right: 0, bottom: 0, left: 0 } }
}

beforeEach(() => {
  frames = new Map()
  next_frame_id = 1
  answer = shallowRef(null)
  on_apply = vi.fn((_measurement, next) => {
    if (!isSameAnswer(answer.value, next)) answer.value = next
  })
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
})

describe('createMeasureScheduler', () => {
  test('the first report is applied immediately without a frame', () => {
    const { onMeasure } = makeScheduler()

    onMeasure(measurementOf(800))

    expect(answer.value.layout_mode).toBe('side-dock')
    expect(requestAnimationFrame).not.toHaveBeenCalled()
  })

  test('a later report waits for an animation frame', () => {
    const { onMeasure } = makeScheduler()
    onMeasure(measurementOf(800))

    onMeasure(measurementOf(1400))

    expect(answer.value.layout_mode).toBe('side-dock')
    runFrames()
    expect(answer.value.layout_mode).toBe('desktop')
  })

  test('reports within one frame schedule one frame and the last wins', () => {
    const { onMeasure } = makeScheduler()
    onMeasure(measurementOf(800))
    const seen = vi.fn()
    watch(answer, seen, { flush: 'sync' })

    onMeasure(measurementOf(1400))
    onMeasure(measurementOf(1500))
    onMeasure(measurementOf(300))

    expect(requestAnimationFrame).toHaveBeenCalledTimes(1)
    runFrames()
    expect(answer.value.layout_mode).toBe('bottom-dock')
    expect(seen).toHaveBeenCalledTimes(1)
  })

  test('a report after a flushed frame schedules a new frame', () => {
    const { onMeasure } = makeScheduler()
    onMeasure(measurementOf(800))
    onMeasure(measurementOf(1400))
    runFrames()

    onMeasure(measurementOf(300))

    expect(requestAnimationFrame).toHaveBeenCalledTimes(2)
    runFrames()
    expect(answer.value.layout_mode).toBe('bottom-dock')
  })

  test('on_apply receives the measurement, its framed answer and the cause', () => {
    const { onMeasure } = makeScheduler()
    const first = measurementOf(800)
    const second = measurementOf(1400)

    onMeasure(first)
    onMeasure(second, 'rotation')
    window.dispatchEvent(new Event('resize'))

    expect(on_apply).toHaveBeenNthCalledWith(
      1,
      first,
      expect.objectContaining({ layout_mode: 'side-dock' }),
      undefined
    )
    expect(on_apply).toHaveBeenNthCalledWith(
      2,
      second,
      expect.objectContaining({ layout_mode: 'desktop' }),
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
    expect(answer.value.layout_mode).toBe('side-dock')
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

    expect(answer.value.layout_mode).toBe('bottom-dock')
  })

  test('the first report applies at once even when tagged as a rotation', () => {
    const { onMeasure } = makeScheduler()

    onMeasure(measurementOf(800), 'rotation')

    expect(answer.value.layout_mode).toBe('side-dock')
    expect(requestAnimationFrame).not.toHaveBeenCalled()
  })

  test('a later rotation report holds until the next window resize', () => {
    const { onMeasure } = makeScheduler()
    onMeasure(measurementOf(800))

    onMeasure(measurementOf(1400), 'rotation')
    runFrames()

    expect(requestAnimationFrame).not.toHaveBeenCalled()
    expect(answer.value.layout_mode).toBe('side-dock')
    window.dispatchEvent(new Event('resize'))
    expect(answer.value.layout_mode).toBe('desktop')
  })

  test('reports arriving during a hold replace the held one', () => {
    const { onMeasure } = makeScheduler()
    onMeasure(measurementOf(800))
    onMeasure(measurementOf(1400), 'rotation')

    onMeasure(measurementOf(1500))
    onMeasure(measurementOf(300))

    expect(requestAnimationFrame).not.toHaveBeenCalled()
    window.dispatchEvent(new Event('resize'))
    expect(answer.value.layout_mode).toBe('bottom-dock')
  })

  test('a report after the release schedules a frame again', () => {
    const { onMeasure } = makeScheduler()
    onMeasure(measurementOf(800))
    onMeasure(measurementOf(1400), 'rotation')
    window.dispatchEvent(new Event('resize'))

    onMeasure(measurementOf(300))

    expect(requestAnimationFrame).toHaveBeenCalledTimes(1)
    runFrames()
    expect(answer.value.layout_mode).toBe('bottom-dock')
  })

  test('a resize with nothing held changes nothing', () => {
    const { onMeasure } = makeScheduler()
    onMeasure(measurementOf(800))

    window.dispatchEvent(new Event('resize'))

    expect(answer.value.layout_mode).toBe('side-dock')
  })

  test('a hold drops a pending frame so only the held report lands', () => {
    const { onMeasure } = makeScheduler()
    onMeasure(measurementOf(800))
    onMeasure(measurementOf(300))

    onMeasure(measurementOf(1400), 'rotation')
    runFrames()

    expect(answer.value.layout_mode).toBe('side-dock')
    window.dispatchEvent(new Event('resize'))
    expect(answer.value.layout_mode).toBe('desktop')
  })

  test('a rotation report matching the page width applies at once without listening for resize', () => {
    vi.stubGlobal('innerWidth', 1400)
    const add = vi.spyOn(window, 'addEventListener')
    const { onMeasure } = makeScheduler()
    onMeasure(measurementOf(800))

    onMeasure(measurementOf(1400), 'rotation')

    expect(answer.value.layout_mode).toBe('desktop')
    expect(add).not.toHaveBeenCalledWith('resize', expect.anything())
    add.mockRestore()
  })

  test('a rotation then a same-width report at the already-resized width leaves nothing held', () => {
    const { onMeasure } = makeScheduler()
    onMeasure(measurementOf(800))
    vi.stubGlobal('innerWidth', 1400)

    onMeasure(measurementOf(1400), 'rotation')
    onMeasure(measurementOf(1400))
    runFrames()

    expect(answer.value.layout_mode).toBe('desktop')
    onMeasure(measurementOf(300))
    runFrames()
    expect(answer.value.layout_mode).toBe('bottom-dock')
  })

  test('a non-rotation report matching the page width releases a hold', () => {
    const { onMeasure } = makeScheduler()
    onMeasure(measurementOf(800))
    onMeasure(measurementOf(1400), 'rotation')
    vi.stubGlobal('innerWidth', 300)

    onMeasure(measurementOf(300))

    expect(answer.value.layout_mode).toBe('bottom-dock')
    onMeasure(measurementOf(1400))
    expect(requestAnimationFrame).toHaveBeenCalledTimes(1)
  })

  test('cancel removes the resize listener so a held report never lands', () => {
    const { onMeasure, cancel } = makeScheduler()
    onMeasure(measurementOf(800))
    onMeasure(measurementOf(1400), 'rotation')

    cancel()
    window.dispatchEvent(new Event('resize'))

    expect(answer.value.layout_mode).toBe('side-dock')
  })
})
