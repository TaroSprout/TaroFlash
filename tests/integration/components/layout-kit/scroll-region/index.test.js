import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { mount, flushPromises } from '@vue/test-utils'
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

import ScrollRegion from '@/components/layout-kit/scroll-region/index.vue'

function mountRegion() {
  return mount(ScrollRegion, { global: { stubs: { transition: false } } })
}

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
    const wrapper = mountRegion()

    await overflow()

    expect(mockScrollHandleEnter).toHaveBeenCalledOnce()
    wrapper.unmount()
  })

  test('reduced motion finishes the transition on the spot, with no tween', async () => {
    reduced_motion.ref.value = true
    const wrapper = mountRegion()

    await overflow()

    expect(mockScrollHandleEnter).not.toHaveBeenCalled()
    expect(wrapper.find('[data-testid="scroll-region__handle"]').exists()).toBe(true)
    wrapper.unmount()
  })
})
