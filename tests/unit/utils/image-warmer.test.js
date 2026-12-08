import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { createImageWarmer } from '@/utils/image-warmer'

let images

function stubImage(decode = () => vi.fn().mockResolvedValue(undefined)) {
  vi.stubGlobal(
    'Image',
    class {
      src = ''
      decode = decode()
      constructor() {
        images.push(this)
      }
    }
  )
}

beforeEach(() => {
  images = []
  stubImage()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('createImageWarmer', () => {
  test('decodes every image it is handed', () => {
    createImageWarmer().warm(['a.png', 'b.png'])

    expect(images.map((img) => img.src)).toEqual(['a.png', 'b.png'])
    expect(images.every((img) => img.decode.mock.calls.length === 1)).toBe(true)
  })

  test('warms each image only once', () => {
    const warmer = createImageWarmer()

    warmer.warm(['a.png'])
    warmer.warm(['a.png', 'b.png'])

    expect(images.map((img) => img.src)).toEqual(['a.png', 'b.png'])
  })

  test('ignores an image that fails to decode', async () => {
    const failing = vi.fn().mockRejectedValue(new Error('broken'))
    stubImage(() => failing)

    expect(() => createImageWarmer().warm(['broken.png'])).not.toThrow()
    await Promise.resolve()
    expect(failing).toHaveBeenCalledOnce()
  })
})
