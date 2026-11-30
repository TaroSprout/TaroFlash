import { describe, test, expect } from 'vite-plus/test'
import { mount } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'
import UiFinishLayer from '@/components/ui-kit/finish-layer/index.vue'

function mountLayer(props = {}, slots = {}) {
  return mount(UiFinishLayer, {
    props: { finish: 'foil', ...props },
    slots: { default: '<p data-testid="content">face</p>', ...slots }
  })
}

function clipChildren(wrapper) {
  const clip = wrapper.get('[data-testid="ui-finish-layer__clip"]').element

  return [...clip.children].map((child) => child.dataset.testid)
}

function mountWithRefresh(props) {
  const layer = ref(null)
  const Host = defineComponent(() => () => [
    h(UiFinishLayer, { ref: layer, ...props }),
    h('button', { 'data-testid': 'refresh', onClick: () => layer.value.refresh() })
  ])

  return mount(Host, { attachTo: document.body })
}

describe('UiFinishLayer without WebGL', () => {
  test('renders in css mode with the finish on the root', () => {
    const wrapper = mountLayer({ finish: 'holo' })
    const root = wrapper.get('[data-testid="ui-finish-layer"]')

    expect(root.attributes('data-render')).toBe('css')
    expect(root.attributes('data-finish')).toBe('holo')
  })

  test('renders no light canvases', () => {
    const wrapper = mountLayer()

    expect(wrapper.findAll('[data-testid="ui-finish-layer__light"]')).toHaveLength(0)
  })

  test('places the slot content after the base and before the fallback', () => {
    const wrapper = mountLayer({}, { fallback: '<span data-testid="fallback">sheen</span>' })

    expect(clipChildren(wrapper)).toEqual([
      'ui-finish-layer__base',
      'ui-finish-layer__content',
      'fallback'
    ])
    expect(wrapper.get('[data-testid="ui-finish-layer__content"]').text()).toBe('face')
  })

  test('hides the base canvas from assistive tech', () => {
    const wrapper = mountLayer()

    expect(wrapper.get('[data-testid="ui-finish-layer__base"]').attributes('aria-hidden')).toBe(
      'true'
    )
  })

  test('renders nothing after the content when no fallback is given', () => {
    const wrapper = mountLayer()

    expect(clipChildren(wrapper)).toEqual(['ui-finish-layer__base', 'ui-finish-layer__content'])
  })

  test('keeps the slot content live when sweep flips', async () => {
    const wrapper = mountLayer()
    const content = wrapper.get('[data-testid="content"]').element

    await wrapper.setProps({ sweep: true })

    expect(wrapper.get('[data-testid="content"]').element).toBe(content)
  })

  test('refresh is exposed and safe without a surface', async () => {
    const wrapper = mountWithRefresh({ finish: 'foil' })

    await wrapper.get('[data-testid="refresh"]').trigger('click')

    expect(wrapper.get('[data-testid="ui-finish-layer"]').attributes('data-render')).toBe('css')
  })
})
