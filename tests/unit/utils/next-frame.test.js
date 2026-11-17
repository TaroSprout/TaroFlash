import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { nextFrame } from '@/utils/next-frame'

let frames

beforeEach(() => {
  frames = []
  vi.stubGlobal(
    'requestAnimationFrame',
    vi.fn((callback) => {
      frames.push(callback)
      return frames.length
    })
  )
})

describe('nextFrame', () => {
  test('stays pending until the frame callback fires', async () => {
    const settled = vi.fn()

    nextFrame().then(settled)
    for (let i = 0; i < 20; i++) await Promise.resolve()

    expect(settled).not.toHaveBeenCalled()

    frames[0](16)
    await vi.waitFor(() => expect(settled).toHaveBeenCalledTimes(1))
  })

  test('resolves with the timestamp the frame passes', async () => {
    const promise = nextFrame()

    frames[0](1234.5)

    await expect(promise).resolves.toBe(1234.5)
  })

  test('requests exactly one frame per call', async () => {
    const first = nextFrame()

    expect(requestAnimationFrame).toHaveBeenCalledTimes(1)

    const second = nextFrame()

    expect(requestAnimationFrame).toHaveBeenCalledTimes(2)

    frames.forEach((callback) => callback(1))
    await Promise.all([first, second])

    expect(requestAnimationFrame).toHaveBeenCalledTimes(2)
  })
})
