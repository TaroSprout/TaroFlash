import { describe, test, expect, vi } from 'vite-plus/test'
import { shallowMount } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'

const { layoutAnswer } = vi.hoisted(() => ({ layoutAnswer: { ref: null } }))
vi.mock('@/layout-context/context', async () => {
  const { shallowRef } = await import('vue')
  layoutAnswer.ref = shallowRef(null)
  return { useLayoutContext: () => ({ answer: layoutAnswer.ref }) }
})

const ModeViewStub = defineComponent({
  name: 'ModeView',
  setup: () => () => h('div', { 'data-testid': 'mode-view-stub' })
})

const ModeSelectStub = defineComponent({
  name: 'ModeSelect',
  setup: () => () => h('div', { 'data-testid': 'mode-select-stub' })
})

import ModeToolbar from '@/views/deck/mode-toolbar/index.vue'
import { cardEditorKey } from '@/views/deck/composables'

function mount({ is_selecting = false, is_desktop = false, layout_mode } = {}) {
  layoutAnswer.ref.value = { layout_mode: layout_mode ?? (is_desktop ? 'desktop' : 'side-dock') }
  return shallowMount(ModeToolbar, {
    global: {
      provide: { [cardEditorKey]: { selection: { is_selecting: ref(is_selecting) } } },
      stubs: { ModeView: ModeViewStub, ModeSelect: ModeSelectStub }
    }
  })
}

describe('mode-toolbar/index', () => {
  test('renders ModeView when not selecting, regardless of viewport', () => {
    const wrapper = mount({ is_selecting: false, is_desktop: false })
    expect(wrapper.find('[data-testid="mode-view-stub"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="mode-select-stub"]').exists()).toBe(false)
  })

  test('renders ModeSelect when selecting below xl (tablet range)', () => {
    const wrapper = mount({ is_selecting: true, is_desktop: false })
    expect(wrapper.find('[data-testid="mode-select-stub"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="mode-view-stub"]').exists()).toBe(false)
  })

  test('renders ModeView when selecting at true desktop (xl and above)', () => {
    const wrapper = mount({ is_selecting: true, is_desktop: true })
    expect(wrapper.find('[data-testid="mode-view-stub"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="mode-select-stub"]').exists()).toBe(false)
  })

  test('renders ModeView when not selecting at desktop', () => {
    const wrapper = mount({ is_selecting: false, is_desktop: true })
    expect(wrapper.find('[data-testid="mode-view-stub"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="mode-select-stub"]').exists()).toBe(false)
  })

  test.each(['bottom-dock', 'side-dock'])(
    'renders ModeSelect when selecting in a %s layout',
    (layout_mode) => {
      const wrapper = mount({ is_selecting: true, layout_mode })
      expect(wrapper.find('[data-testid="mode-select-stub"]').exists()).toBe(true)
      expect(wrapper.find('[data-testid="mode-view-stub"]').exists()).toBe(false)
    }
  )

  test('renders ModeSelect when selecting before the layout answer exists', () => {
    const wrapper = mount({ is_selecting: true })
    layoutAnswer.ref.value = null
    return wrapper.vm.$nextTick().then(() => {
      expect(wrapper.find('[data-testid="mode-select-stub"]').exists()).toBe(true)
    })
  })

  test('swaps ModeSelect for ModeView when the layout becomes desktop while selecting', async () => {
    const wrapper = mount({ is_selecting: true, layout_mode: 'side-dock' })
    expect(wrapper.find('[data-testid="mode-select-stub"]').exists()).toBe(true)

    layoutAnswer.ref.value = { layout_mode: 'desktop' }
    await wrapper.vm.$nextTick()
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))

    expect(wrapper.find('[data-testid="mode-view-stub"]').exists()).toBe(true)
  })
})
