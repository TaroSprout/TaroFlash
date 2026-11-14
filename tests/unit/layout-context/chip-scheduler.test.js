import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { shallowRef } from 'vue'
import { createChipScheduler } from '@/layout-context/chip-scheduler'

let frames
let next_frame_id
let status_chip
let scheduler

function runFrames() {
  const queued = [...frames.values()]
  frames.clear()
  queued.forEach((callback) => callback())
}

function chipOf(x = 100, overrides = {}) {
  return { x, y: 10, width: 120, height: 36, ...overrides }
}

beforeEach(() => {
  frames = new Map()
  next_frame_id = 1
  status_chip = shallowRef(null)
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
  scheduler = createChipScheduler(status_chip)
})

afterEach(() => {
  scheduler.cancel()
  vi.unstubAllGlobals()
})

describe('createChipScheduler', () => {
  test('the first report applies immediately without waiting for a frame', () => {
    scheduler.onChip(chipOf())

    expect(status_chip.value).toEqual(chipOf())
    expect(requestAnimationFrame).not.toHaveBeenCalled()
  })

  test('a first null report leaves the chip null', () => {
    scheduler.onChip(null)

    expect(status_chip.value).toBeNull()
  })

  test('a later report waits for the next frame', () => {
    scheduler.onChip(chipOf(100))

    scheduler.onChip(chipOf(200))
    expect(status_chip.value).toEqual(chipOf(100))

    runFrames()
    expect(status_chip.value).toEqual(chipOf(200))
  })

  test('several reports inside one frame schedule a single frame and the last one wins', () => {
    scheduler.onChip(chipOf(100))

    scheduler.onChip(chipOf(200))
    scheduler.onChip(chipOf(300))
    scheduler.onChip(chipOf(400))

    expect(requestAnimationFrame).toHaveBeenCalledTimes(1)
    runFrames()
    expect(status_chip.value).toEqual(chipOf(400))
  })

  test('a report after a flushed frame schedules a new frame', () => {
    scheduler.onChip(chipOf(100))
    scheduler.onChip(chipOf(200))
    runFrames()

    scheduler.onChip(chipOf(300))
    runFrames()

    expect(requestAnimationFrame).toHaveBeenCalledTimes(2)
    expect(status_chip.value).toEqual(chipOf(300))
  })

  test('a later null report clears the chip on the next frame', () => {
    scheduler.onChip(chipOf())

    scheduler.onChip(null)
    runFrames()

    expect(status_chip.value).toBeNull()
  })

  test('a duration change alone does not replace an unmoved chip', () => {
    scheduler.onChip(chipOf())
    const first = status_chip.value

    scheduler.onChip(chipOf(100, { duration: 0.3 }))
    runFrames()

    expect(status_chip.value).toBe(first)
  })

  test('a moved chip keeps the duration it arrived with', () => {
    scheduler.onChip(chipOf())

    scheduler.onChip(chipOf(200, { duration: 0.3 }))
    runFrames()

    expect(status_chip.value).toEqual(chipOf(200, { duration: 0.3 }))
  })

  test.each([
    ['x', { x: 101 }],
    ['y', { y: 11 }],
    ['width', { width: 121 }],
    ['height', { height: 37 }]
  ])('a change in %s replaces the chip', (_label, change) => {
    scheduler.onChip(chipOf())

    scheduler.onChip(chipOf(100, change))
    runFrames()

    expect(status_chip.value).toEqual(chipOf(100, change))
  })

  test('an identical frame keeps the same ref value so watchers do not fire', () => {
    scheduler.onChip(chipOf())
    const first = status_chip.value

    scheduler.onChip(chipOf())
    runFrames()

    expect(status_chip.value).toBe(first)
  })

  test('a repeated null keeps the ref null', () => {
    scheduler.onChip(null)
    scheduler.onChip(null)
    runFrames()

    expect(status_chip.value).toBeNull()
  })

  test('cancel drops the pending chip and its frame', () => {
    scheduler.onChip(chipOf(100))
    scheduler.onChip(chipOf(200))

    scheduler.cancel()
    runFrames()

    expect(cancelAnimationFrame).toHaveBeenCalledTimes(1)
    expect(status_chip.value).toEqual(chipOf(100))
  })

  test('cancel with nothing pending does not cancel a frame', () => {
    scheduler.onChip(chipOf())

    scheduler.cancel()

    expect(cancelAnimationFrame).not.toHaveBeenCalled()
  })

  test('after cancel a new report schedules a fresh frame', () => {
    scheduler.onChip(chipOf(100))
    scheduler.onChip(chipOf(200))
    scheduler.cancel()

    scheduler.onChip(chipOf(300))
    runFrames()

    expect(status_chip.value).toEqual(chipOf(300))
  })
})
