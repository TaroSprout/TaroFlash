import '@/styles/main.css'

import { describe, test, expect, afterEach } from 'vite-plus/test'
import { mount, flushPromises } from '@vue/test-utils'
import { defineComponent, h, nextTick, reactive, ref } from 'vue'
import UiPopover from '@/components/ui-kit/popover.vue'
import { useAnchoredPlacement } from '@/overlay/placement/anchored'
import { slotStub } from '@tests/helpers/slot-stub'

let wrappers = []
let anchors = []
let placement_result

function makeAnchor(parent = document.body) {
  const el = document.createElement('button')
  el.style.cssText = 'position: fixed; left: 300px; top: 300px; width: 80px; height: 30px;'
  parent.appendChild(el)
  anchors.push(el)
  return el
}

function mountWithFrame(
  initial_props = {},
  { side = 'bottom', anchor = makeAnchor(), slots } = {}
) {
  const props = reactive({ ...initial_props })
  const Harness = defineComponent({
    setup() {
      const floating = ref(null)
      placement_result = useAnchoredPlacement(
        () => ({ anchor: () => anchor, side, fallback_placements: [side] }),
        floating,
        () => true
      )
      return () =>
        h(
          'div',
          { ref: (el) => (floating.value = el), style: placement_result.style.value },
          h(UiPopover, props, slots ?? { default: slotStub('content', undefined, 'span') })
        )
    }
  })
  const wrapper = mount(Harness, { attachTo: document.body })
  wrappers.push(wrapper)
  wrapper.popover_props = props
  return wrapper
}

function mountBare(props = {}, slots = {}) {
  const wrapper = mount(UiPopover, { props, slots, attachTo: document.body })
  wrappers.push(wrapper)
  return wrapper
}

afterEach(() => {
  while (wrappers.length > 0) wrappers.pop().unmount()
  while (anchors.length > 0) anchors.pop().remove()
})

describe('UiPopover content', () => {
  test('renders the default slot', () => {
    const wrapper = mountBare({}, { default: slotStub('content', undefined, 'span') })

    expect(wrapper.find('[data-testid="content"]').exists()).toBe(true)
  })

  test('renders the arrow by default and omits it with use_arrow false', () => {
    expect(mountBare().find('[data-testid="ui-kit-popover__arrow"]').exists()).toBe(true)
    expect(
      mountBare({ use_arrow: false }).find('[data-testid="ui-kit-popover__arrow"]').exists()
    ).toBe(false)
  })

  test('the arrow slot replaces the default triangle and receives the side', () => {
    const wrapper = mountBare({}, { arrow: slotStub('custom-arrow', ({ side }) => side, 'i') })

    expect(wrapper.find('[data-testid="custom-arrow"]').text()).toBe('top')
  })

  test('the diamond shape draws a plain box arrow instead of the svg triangle', () => {
    const triangle = mountBare()
    const diamond = mountBare({ arrow_shape: 'diamond' })

    expect(triangle.find('[data-testid="ui-kit-popover__arrow"] svg').exists()).toBe(true)
    expect(diamond.find('[data-testid="ui-kit-popover__arrow"] svg').exists()).toBe(false)
  })

  test('stamps the station it paints in', () => {
    const wrapper = mountBare({ station: 'float' })

    expect(wrapper.find('[data-testid="ui-kit-popover"]').attributes('data-station')).toBe('float')
  })

  test('the arrow box is twice arrow_size wide and high', () => {
    const wrapper = mountBare({ arrow_size: 8 })

    const style = wrapper.find('[data-testid="ui-kit-popover__arrow"]').element.style
    expect(style.width).toBe('16px')
    expect(style.height).toBe('16px')
  })
})

describe('UiPopover shadow', () => {
  test('shadow true casts a drop shadow round the panel', () => {
    const wrapper = mountBare({ shadow: true })

    const style = getComputedStyle(wrapper.find('[data-testid="ui-kit-popover"]').element)
    expect(style.filter).toContain('drop-shadow')
  })

  test('no shadow prop casts none', () => {
    const wrapper = mountBare()

    const style = getComputedStyle(wrapper.find('[data-testid="ui-kit-popover"]').element)
    expect(style.filter).toBe('none')
  })

  test('shadow bevel-sm draws the bevel, not the soft drop shadow', () => {
    const soft = mountBare({ shadow: true })
    const bevel = mountBare({ shadow: 'bevel-sm' })

    const filter = (wrapper) =>
      getComputedStyle(wrapper.find('[data-testid="ui-kit-popover"]').element).filter

    expect(filter(bevel)).toContain('drop-shadow')
    expect(filter(bevel)).not.toBe(filter(soft))
  })
})

describe('UiPopover inside an anchored placement', () => {
  test('without a frame the popover reads as the top side', () => {
    const wrapper = mountBare()

    expect(wrapper.find('[data-testid="ui-kit-popover__arrow"]').element.style.bottom).toBe('-10px')
  })

  test.each([
    ['top', 'bottom'],
    ['bottom', 'top'],
    ['left', 'right'],
    ['right', 'left']
  ])('on the %s side the arrow sits on the %s edge', async (side, edge) => {
    const wrapper = mountWithFrame({}, { side })
    await flushPromises()

    expect(
      wrapper.find('[data-testid="ui-kit-popover__arrow"]').element.style.getPropertyValue(edge)
    ).toBe('-10px')
  })

  test('the arrow offset follows arrow_size', async () => {
    const wrapper = mountWithFrame({ arrow_size: 6 }, { side: 'bottom' })
    await flushPromises()

    expect(wrapper.find('[data-testid="ui-kit-popover__arrow"]').element.style.top).toBe('-6px')
  })

  test('publishes its look to the placement', async () => {
    mountWithFrame({ transition_duration: 250, pop: false, arrow_size: 7 })
    await flushPromises()

    expect(placement_result.look.value.fade_ms).toBe(250)
    expect(placement_result.look.value.pop).toBe(false)
    expect(placement_result.look.value.arrow_size).toBe(7)
    expect(placement_result.look.value.arrow_el).not.toBeNull()
    expect(placement_result.look.value.arrow_reach).toBe(7)
  })

  test('a prop change reaches the placement look', async () => {
    const wrapper = mountWithFrame({ transition_duration: 100 })
    await flushPromises()

    wrapper.popover_props.transition_duration = 400
    wrapper.popover_props.pop = false
    await nextTick()

    expect(placement_result.look.value.fade_ms).toBe(400)
    expect(placement_result.look.value.pop).toBe(false)
  })

  test('pop defaults on', async () => {
    mountWithFrame()
    await flushPromises()

    expect(placement_result.look.value.pop).toBe(true)
  })

  test('without an arrow the placement reserves no arrow reach', async () => {
    mountWithFrame({ use_arrow: false })
    await flushPromises()

    expect(placement_result.look.value.arrow_el).toBeNull()
    expect(placement_result.look.value.arrow_reach).toBe(0)
  })

  test('a diamond arrow reaches half its diagonal past the edge', async () => {
    mountWithFrame({ arrow_shape: 'diamond', arrow_size: 10 })
    await flushPromises()

    expect(placement_result.look.value.arrow_reach).toBeCloseTo(10 * Math.SQRT2)
  })

  test('takes the palette of the anchor scope', async () => {
    const scope = document.createElement('section')
    scope.dataset.palette = 'danger'
    document.body.appendChild(scope)
    anchors.push(scope)
    const wrapper = mountWithFrame({}, { anchor: makeAnchor(scope) })
    await flushPromises()

    expect(wrapper.find('[data-testid="ui-kit-popover"]').attributes('data-palette')).toBe('danger')
  })

  test('carries no palette when the anchor sits outside any scope', async () => {
    const wrapper = mountWithFrame()
    await flushPromises()

    expect(
      wrapper.find('[data-testid="ui-kit-popover"]').attributes('data-palette')
    ).toBeUndefined()
  })
})
