import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { createFrameBatch } from '@/layout-context/frame-batch'

let frames
let next_frame_id
let apply
let batch

function runFrames() {
  const queued = [...frames.values()]
  frames.clear()
  queued.forEach((callback) => callback())
}

beforeEach(() => {
  frames = new Map()
  next_frame_id = 1
  apply = vi.fn()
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
  batch = createFrameBatch(apply)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('createFrameBatch', () => {
  test('a queued value is not applied before the frame', () => {
    batch.queue('a')

    expect(apply).not.toHaveBeenCalled()
  })

  test('the frame applies the queued value once', () => {
    batch.queue('a')

    runFrames()

    expect(apply).toHaveBeenCalledTimes(1)
    expect(apply).toHaveBeenCalledWith('a')
  })

  test('several values in one batch schedule one frame and the latest wins', () => {
    batch.queue('a')
    batch.queue('b')
    batch.queue('c')

    expect(requestAnimationFrame).toHaveBeenCalledTimes(1)
    runFrames()

    expect(apply).toHaveBeenCalledTimes(1)
    expect(apply).toHaveBeenCalledWith('c')
  })

  test('a falsy value is still applied', () => {
    batch.queue(null)
    runFrames()
    batch.queue(undefined)
    runFrames()
    batch.queue(0)
    runFrames()

    expect(apply.mock.calls).toEqual([[null], [undefined], [0]])
  })

  test('a value queued after a flush schedules a new frame', () => {
    batch.queue('a')
    runFrames()

    batch.queue('b')
    runFrames()

    expect(requestAnimationFrame).toHaveBeenCalledTimes(2)
    expect(apply.mock.calls).toEqual([['a'], ['b']])
  })

  test('cancel drops the pending value and its frame', () => {
    batch.queue('a')

    batch.cancel()
    runFrames()

    expect(cancelAnimationFrame).toHaveBeenCalledTimes(1)
    expect(apply).not.toHaveBeenCalled()
  })

  test('cancel with nothing pending does not cancel a frame', () => {
    batch.cancel()

    expect(cancelAnimationFrame).not.toHaveBeenCalled()
  })

  test('a value queued after cancel schedules a fresh frame', () => {
    batch.queue('a')
    batch.cancel()

    batch.queue('b')
    runFrames()

    expect(requestAnimationFrame).toHaveBeenCalledTimes(2)
    expect(apply.mock.calls).toEqual([['b']])
  })
})
