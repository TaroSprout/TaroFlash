import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { flushPromises } from '@vue/test-utils'
import { nextTick } from 'vue'

const { mockScrollHandleEnter, reduced_motion, overflowing } = vi.hoisted(() => ({
  mockScrollHandleEnter: vi.fn(),
  reduced_motion: { ref: null },
  overflowing: { ref: null }
}))

vi.mock('@/utils/animations/scroll-handle', () => ({
  scrollHandleEnter: mockScrollHandleEnter
}))

vi.mock('@/platform/media-query', async () => {
  const { ref } = await import('vue')
  const query = ref(false)
  reduced_motion.ref = query
  return { useMatchMedia: () => query }
})

vi.mock('@/components/layout-kit/scroll-region/use-scroll-metrics', async () => {
  const { ref } = await import('vue')
  const shown = ref(false)
  overflowing.ref = shown
  return {
    useScrollMetrics: () => ({
      overflowing: shown,
      progress: ref(0),
      visible_fraction: ref(0.5),
      scrolling: ref(false),
      scrollToProgress: vi.fn()
    })
  }
})

import { ScrollRegion } from '@tests/support/components/layout-kit/scroll-region/scroll-region'

async function overflow() {
  overflowing.ref.value = true
  await nextTick()
  await flushPromises()
}

beforeEach(() => {
  mockScrollHandleEnter.mockClear()
  reduced_motion.ref.value = false
  overflowing.ref.value = false
})

describe('ScrollRegion handle entrance', () => {
  test('plays the handle entrance when the region starts overflowing', async () => {
    const region = ScrollRegion.mount({ stubs: { transition: false } })

    await overflow()

    expect(mockScrollHandleEnter).toHaveBeenCalledOnce()
    region.unmount()
  })

  test('reduced motion finishes the transition on the spot, with no tween', async () => {
    reduced_motion.ref.value = true
    const region = ScrollRegion.mount({ stubs: { transition: false } })

    await overflow()

    expect(mockScrollHandleEnter).not.toHaveBeenCalled()
    expect(region.handle.exists()).toBe(true)
    region.unmount()
  })
})
