import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { shallowRef, watch } from 'vue'
import { createMeasureScheduler } from '@/layout-context/measure-scheduler'

let frames
let next_frame_id
let answer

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
  vi.unstubAllGlobals()
})

describe('createMeasureScheduler', () => {
  test('the first report is applied immediately without a frame', () => {
    const { onMeasure } = createMeasureScheduler(answer)

    onMeasure(measurementOf(800))

    expect(answer.value.layout_mode).toBe('side-dock')
    expect(requestAnimationFrame).not.toHaveBeenCalled()
  })

  test('a later report waits for an animation frame', () => {
    const { onMeasure } = createMeasureScheduler(answer)
    onMeasure(measurementOf(800))

    onMeasure(measurementOf(1400))

    expect(answer.value.layout_mode).toBe('side-dock')
    runFrames()
    expect(answer.value.layout_mode).toBe('desktop')
  })

  test('reports within one frame schedule one frame and the last wins', () => {
    const { onMeasure } = createMeasureScheduler(answer)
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
    const { onMeasure } = createMeasureScheduler(answer)
    onMeasure(measurementOf(800))
    onMeasure(measurementOf(1400))
    runFrames()

    onMeasure(measurementOf(300))

    expect(requestAnimationFrame).toHaveBeenCalledTimes(2)
    runFrames()
    expect(answer.value.layout_mode).toBe('bottom-dock')
  })

  test('an unchanged answer is not rewritten', () => {
    const { onMeasure } = createMeasureScheduler(answer)
    onMeasure(measurementOf(800))
    const first = answer.value
    const seen = vi.fn()
    watch(answer, seen, { flush: 'sync' })

    onMeasure(measurementOf(900))
    runFrames()

    expect(seen).not.toHaveBeenCalled()
    expect(answer.value).toBe(first)
  })

  test('cancel drops a pending frame so its report never lands', () => {
    const { onMeasure, cancel } = createMeasureScheduler(answer)
    onMeasure(measurementOf(800))
    onMeasure(measurementOf(1400))

    cancel()
    runFrames()

    expect(cancelAnimationFrame).toHaveBeenCalledTimes(1)
    expect(answer.value.layout_mode).toBe('side-dock')
  })

  test('cancel with nothing pending cancels no frame', () => {
    const { onMeasure, cancel } = createMeasureScheduler(answer)
    onMeasure(measurementOf(800))

    cancel()

    expect(cancelAnimationFrame).not.toHaveBeenCalled()
  })

  test('a report after cancel schedules a fresh frame', () => {
    const { onMeasure, cancel } = createMeasureScheduler(answer)
    onMeasure(measurementOf(800))
    onMeasure(measurementOf(1400))
    cancel()

    onMeasure(measurementOf(300))
    runFrames()

    expect(answer.value.layout_mode).toBe('bottom-dock')
  })
})
