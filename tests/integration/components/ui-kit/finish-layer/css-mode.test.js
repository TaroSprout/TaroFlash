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

  test.each([
    ['plain', ['ui-finish-layer__base', 'ui-finish-layer__content', 'ui-finish-layer__sheen']],
    [
      'foil',
      [
        'ui-finish-layer__base',
        'ui-finish-layer__face',
        'ui-finish-layer__overlay',
        'ui-finish-layer__glide',
        'ui-finish-layer__content',
        'ui-finish-layer__sheen'
      ]
    ],
    [
      'holo',
      [
        'ui-finish-layer__base',
        'ui-finish-layer__face',
        'ui-finish-layer__hue-shift',
        'ui-finish-layer__overlay',
        'ui-finish-layer__glide',
        'ui-finish-layer__content',
        'ui-finish-layer__sheen'
      ]
    ]
  ])('draws the %s fallback layers around the content', (finish, order) => {
    expect(clipChildren(mountLayer({ finish }))).toEqual(order)
  })

  test('prints the ground slot under the glide and over the face', () => {
    const wrapper = mountLayer({}, { ground: '<i data-testid="print" />' })

    expect(clipChildren(wrapper)).toEqual([
      'ui-finish-layer__base',
      'ui-finish-layer__face',
      'ui-finish-layer__overlay',
      'ui-finish-layer__ground',
      'ui-finish-layer__glide',
      'ui-finish-layer__content',
      'ui-finish-layer__sheen'
    ])
    expect(
      wrapper.get('[data-testid="ui-finish-layer__ground"]').find('[data-testid="print"]').exists()
    ).toBe(true)
    expect(wrapper.get('[data-testid="ui-finish-layer__content"]').text()).toBe('face')
  })

  test.each([
    ['plain', 'paper'],
    ['foil', 'foil'],
    ['holo', 'holo']
  ])('the %s face wears the %s tone', (finish, tone) => {
    const root = mountLayer({ finish }).get('[data-testid="ui-finish-layer"]')

    expect(root.attributes('data-tone')).toBe(tone)
  })

  test('paints the foil sheen from the spec stops and sheen tokens', () => {
    const sheen = mountLayer().get('[data-testid="ui-finish-layer__sheen"]').element

    expect(sheen.style.background).toContain('var(--finish-sheen-0) 45%, transparent) 34%')
    expect(sheen.style.background).toContain('transparent 78%')
  })

  test.each([
    ['plain', '1.1s'],
    ['foil', '1.6s']
  ])('times the %s css sweep from its spec', (finish, duration) => {
    const style = mountLayer({ finish }).get('[data-testid="ui-finish-layer"]').element.style

    expect(style.getPropertyValue('--finish-sweep-duration')).toBe(duration)
    expect(style.getPropertyValue('--finish-sweep-ease')).toBe('cubic-bezier(0.45, 0, 0.25, 1)')
    expect(style.getPropertyValue('--finish-sweep-rest')).toBe('135%')
  })

  test('marks whether the sweep runs', async () => {
    const wrapper = mountLayer()
    const root = wrapper.get('[data-testid="ui-finish-layer"]')

    expect(root.attributes('data-sweep')).toBe('false')
    await wrapper.setProps({ sweep: true })
    expect(root.attributes('data-sweep')).toBe('true')
  })

  test('hides the base canvas from assistive tech', () => {
    const wrapper = mountLayer()

    expect(wrapper.get('[data-testid="ui-finish-layer__base"]').attributes('aria-hidden')).toBe(
      'true'
    )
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
