import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { nextTick, ref } from 'vue'
import { useHandCoverWarmup } from '@/views/study-session/composables/hand-cover-warmup'

let images

beforeEach(() => {
  images = []
  vi.stubGlobal(
    'Image',
    class {
      src = ''
      decode = vi.fn().mockResolvedValue(undefined)
      constructor() {
        images.push(this)
      }
    }
  )
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('useHandCoverWarmup', () => {
  test('decodes every cover image as soon as the hand is known', () => {
    useHandCoverWarmup(['a.png', 'b.png'])

    expect(images.map((img) => img.src)).toEqual(['a.png', 'b.png'])
    expect(images.every((img) => img.decode.mock.calls.length === 1)).toBe(true)
  })

  test('waits for a hand that arrives later', async () => {
    const covers = ref([])

    useHandCoverWarmup(covers)
    expect(images).toHaveLength(0)

    covers.value = ['a.png']
    await nextTick()

    expect(images.map((img) => img.src)).toEqual(['a.png'])
  })

  test('warms each image only once as the hand changes', async () => {
    const covers = ref(['a.png'])

    useHandCoverWarmup(covers)
    covers.value = ['a.png', 'b.png']
    await nextTick()

    expect(images.map((img) => img.src)).toEqual(['a.png', 'b.png'])
  })

  test('ignores an image that fails to decode', async () => {
    const failing = vi.fn().mockRejectedValue(new Error('broken'))
    vi.stubGlobal(
      'Image',
      class {
        src = ''
        decode = failing
      }
    )

    expect(() => useHandCoverWarmup(['broken.png'])).not.toThrow()
    await Promise.resolve()
    expect(failing).toHaveBeenCalledOnce()
  })
})
