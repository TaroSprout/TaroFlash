import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { shallowRef } from 'vue'
import { createChipScheduler } from '@/layout-context/chip-scheduler'
import { CHIP } from '../../helpers/status-chip'

let frames
let next_frame_id
let status_chip
let scheduler

function runFrames() {
  const queued = [...frames.values()]
  frames.clear()
  queued.forEach((callback) => callback())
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
    scheduler.onChip(CHIP)

    expect(status_chip.value).toEqual(CHIP)
    expect(requestAnimationFrame).not.toHaveBeenCalled()
  })

  test('a first null report clears a seeded chip immediately without waiting for a frame', () => {
    status_chip.value = CHIP

    scheduler.onChip(null)

    expect(status_chip.value).toBeNull()
    expect(requestAnimationFrame).not.toHaveBeenCalled()
  })

  test('a later report waits for the next frame', () => {
    scheduler.onChip({ ...CHIP, x: 100 })

    scheduler.onChip({ ...CHIP, x: 200 })
    expect(status_chip.value).toEqual({ ...CHIP, x: 100 })

    runFrames()
    expect(status_chip.value).toEqual({ ...CHIP, x: 200 })
  })

  test('several reports inside one frame schedule a single frame and the last one wins', () => {
    scheduler.onChip({ ...CHIP, x: 100 })

    scheduler.onChip({ ...CHIP, x: 200 })
    scheduler.onChip({ ...CHIP, x: 300 })
    scheduler.onChip({ ...CHIP, x: 400 })

    expect(requestAnimationFrame).toHaveBeenCalledTimes(1)
    runFrames()
    expect(status_chip.value).toEqual({ ...CHIP, x: 400 })
  })

  test('a report after a flushed frame schedules a new frame', () => {
    scheduler.onChip({ ...CHIP, x: 100 })
    scheduler.onChip({ ...CHIP, x: 200 })
    runFrames()

    scheduler.onChip({ ...CHIP, x: 300 })
    runFrames()

    expect(requestAnimationFrame).toHaveBeenCalledTimes(2)
    expect(status_chip.value).toEqual({ ...CHIP, x: 300 })
  })

  test('a later null report clears the chip on the next frame', () => {
    scheduler.onChip(CHIP)

    scheduler.onChip(null)
    runFrames()

    expect(status_chip.value).toBeNull()
  })

  test('a duration change alone does not replace an unmoved chip', () => {
    scheduler.onChip(CHIP)
    const first = status_chip.value

    scheduler.onChip({ ...CHIP, duration: 0.3 })
    runFrames()

    expect(status_chip.value).toBe(first)
  })

  test('a moved chip keeps the duration it arrived with', () => {
    scheduler.onChip(CHIP)

    scheduler.onChip({ ...CHIP, x: 200, duration: 0.3 })
    runFrames()

    expect(status_chip.value).toEqual({ ...CHIP, x: 200, duration: 0.3 })
  })

  test.each([
    ['x', { x: 101 }],
    ['y', { y: 11 }],
    ['width', { width: 121 }],
    ['height', { height: 37 }]
  ])('a change in %s replaces the chip', (_label, change) => {
    scheduler.onChip(CHIP)

    scheduler.onChip({ ...CHIP, x: 100, ...change })
    runFrames()

    expect(status_chip.value).toEqual({ ...CHIP, x: 100, ...change })
  })

  test('an identical frame keeps the same ref value so watchers do not fire', () => {
    scheduler.onChip(CHIP)
    const first = status_chip.value

    scheduler.onChip(CHIP)
    runFrames()

    expect(status_chip.value).toBe(first)
  })

  test('a repeated null schedules a frame but leaves the already-null ref untouched', () => {
    scheduler.onChip(CHIP)
    scheduler.onChip(null)
    runFrames()
    const cleared = status_chip.value

    scheduler.onChip(null)
    runFrames()

    expect(requestAnimationFrame).toHaveBeenCalledTimes(2)
    expect(status_chip.value).toBe(cleared)
    expect(status_chip.value).toBeNull()
  })

  test('cancel drops the pending chip and its frame', () => {
    scheduler.onChip({ ...CHIP, x: 100 })
    scheduler.onChip({ ...CHIP, x: 200 })

    scheduler.cancel()
    runFrames()

    expect(cancelAnimationFrame).toHaveBeenCalledTimes(1)
    expect(status_chip.value).toEqual({ ...CHIP, x: 100 })
  })

  test('cancel with nothing pending does not cancel a frame', () => {
    scheduler.onChip(CHIP)

    scheduler.cancel()

    expect(cancelAnimationFrame).not.toHaveBeenCalled()
  })

  test('after cancel a new report schedules a fresh frame', () => {
    scheduler.onChip({ ...CHIP, x: 100 })
    scheduler.onChip({ ...CHIP, x: 200 })
    scheduler.cancel()

    scheduler.onChip({ ...CHIP, x: 300 })
    runFrames()

    expect(status_chip.value).toEqual({ ...CHIP, x: 300 })
  })
})
