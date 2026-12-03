import { describe, test, expect } from 'vite-plus/test'
import { computed } from 'vue'
import { ControlsSkeleton } from '@tests/support/views/reader/sections/controls-skeleton/controls-skeleton'
import { readerLayoutKey } from '@/views/reader/composables/reader-layout'
import { readerLayout } from '@/utils/reader/layout'

function mountControls(screen, height = 800, side_dock = false) {
  const layout = computed(() =>
    readerLayout({ width: 600, height, screen, text_size: 'medium', side_dock })
  )
  return ControlsSkeleton.mount({ global: { provide: { [readerLayoutKey]: layout } } })
}

describe('ControlsSkeleton', () => {
  test('flanks the track with its times where the layout keeps them inline', () => {
    const wrapper = mountControls('md')

    expect(wrapper.times).toHaveLength(2)
    expect(wrapper.labels.exists()).toBe(false)
  })

  test('sets its times under the track where the layout stacks them', () => {
    const wrapper = mountControls('sm')

    expect(wrapper.times).toHaveLength(0)
    expect(wrapper.labels.exists()).toBe(true)
  })

  test('closes its gaps in the compact layout', () => {
    expect(mountControls('md', 500).root.classes()).toContain('gap-3')
    expect(mountControls('md').root.classes()).toContain('gap-4')
  })

  test('draws the play, skip and settings placeholders around the track in the full layout', () => {
    const wrapper = mountControls('md')

    expect(wrapper.root.element.children).toHaveLength(5)
  })

  test('draws only the track in the side dock, its buttons living in the dock', () => {
    const wrapper = mountControls('md', 800, true)

    expect(wrapper.root.element.children).toHaveLength(1)
  })

  test('sets the times under the track in the side dock, even where they would sit inline', () => {
    const wrapper = mountControls('lg', 800, true)

    expect(wrapper.times).toHaveLength(0)
    expect(wrapper.labels.exists()).toBe(true)
  })
})
