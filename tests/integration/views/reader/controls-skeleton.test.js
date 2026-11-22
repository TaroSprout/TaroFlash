import { describe, test, expect } from 'vite-plus/test'
import { mount } from '@vue/test-utils'
import { computed } from 'vue'
import ControlsSkeleton from '@/views/reader/controls-skeleton.vue'
import { readerLayoutKey } from '@/views/reader/composables/reader-layout'
import { readerLayout } from '@/utils/reader/layout'

function mountControls(screen, height = 800, side_dock = false) {
  const layout = computed(() =>
    readerLayout({ width: 600, height, screen, text_size: 'medium', side_dock })
  )
  return mount(ControlsSkeleton, { global: { provide: { [readerLayoutKey]: layout } } })
}

describe('ControlsSkeleton', () => {
  test('flanks the track with its times where the layout keeps them inline', () => {
    const wrapper = mountControls('md')

    expect(wrapper.findAll('[data-testid="controls-skeleton__time"]')).toHaveLength(2)
    expect(wrapper.find('[data-testid="controls-skeleton__labels"]').exists()).toBe(false)
  })

  test('sets its times under the track where the layout stacks them', () => {
    const wrapper = mountControls('sm')

    expect(wrapper.findAll('[data-testid="controls-skeleton__time"]')).toHaveLength(0)
    expect(wrapper.find('[data-testid="controls-skeleton__labels"]').exists()).toBe(true)
  })

  test('closes its gaps in the compact layout', () => {
    expect(mountControls('md', 500).find('[data-testid="controls-skeleton"]').classes()).toContain(
      'gap-3'
    )
    expect(mountControls('md').find('[data-testid="controls-skeleton"]').classes()).toContain(
      'gap-4'
    )
  })

  test('draws the play, skip and settings placeholders around the track in the full layout', () => {
    const wrapper = mountControls('md')

    expect(wrapper.find('[data-testid="controls-skeleton"]').element.children).toHaveLength(5)
  })

  test('draws only the track in the side dock, its buttons living in the dock', () => {
    const wrapper = mountControls('md', 800, true)

    expect(wrapper.find('[data-testid="controls-skeleton"]').element.children).toHaveLength(1)
  })

  test('sets the times under the track in the side dock, even where they would sit inline', () => {
    const wrapper = mountControls('lg', 800, true)

    expect(wrapper.findAll('[data-testid="controls-skeleton__time"]')).toHaveLength(0)
    expect(wrapper.find('[data-testid="controls-skeleton__labels"]').exists()).toBe(true)
  })
})
