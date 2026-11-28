import '@/styles/main.css'

import { describe, test, expect, afterEach } from 'vite-plus/test'
import { mount } from '@vue/test-utils'
import { computedStyleOf } from '@tests/helpers/computed-style'
import UiPaperclips from '@/components/ui-kit/paperclips.vue'

let wrapper

function mountPaperclips(props = {}) {
  wrapper = mount(UiPaperclips, {
    props: { amount: 12, ...props },
    attachTo: document.body,
    attrs: { style: 'font-size: 40px' }
  })

  return wrapper
}

afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
})

describe('ui-kit/paperclips', () => {
  test('by default the amount inherits the accent colour of the root', () => {
    mountPaperclips()

    expect(computedStyleOf(wrapper, 'ui-kit-paperclips__amount').color).toBe(
      computedStyleOf(wrapper, 'ui-kit-paperclips').color
    )
  })

  test('ink-amount leaves the amount on the colour of its parent', () => {
    const parent = document.createElement('div')
    parent.className = 'text-ink'
    document.body.appendChild(parent)
    wrapper = mount(UiPaperclips, { props: { amount: 12, inkAmount: true }, attachTo: parent })

    const ink = getComputedStyle(parent).color
    const amount = computedStyleOf(wrapper, 'ui-kit-paperclips__amount').color
    const accent = computedStyleOf(wrapper, 'ui-kit-paperclips__icon').color
    wrapper.unmount()
    wrapper = undefined
    parent.remove()

    expect(amount).toBe(ink)
    expect(accent).not.toBe(ink)
  })

  test('ink-amount keeps the icon on the brand palette and drops it from the root', () => {
    mountPaperclips({ inkAmount: true })

    expect(
      wrapper.find('[data-testid="ui-kit-paperclips"]').attributes('data-palette')
    ).toBeUndefined()
    expect(wrapper.find('[data-testid="ui-kit-paperclips__icon"]').attributes('data-palette')).toBe(
      'brand'
    )
  })

  test('by default the icon is a fixed 16px square', () => {
    mountPaperclips()

    const style = computedStyleOf(wrapper, 'ui-kit-paperclips__icon')
    expect(style.width).toBe('16px')
    expect(style.height).toBe('16px')
  })

  test('scale-icon sizes the icon to the surrounding font size', () => {
    mountPaperclips({ scaleIcon: true })

    const style = computedStyleOf(wrapper, 'ui-kit-paperclips__icon')
    expect(style.width).toBe('40px')
    expect(style.height).toBe('40px')
  })

  test('sitting inline in a block adds no line space beyond its own height', () => {
    const parent = document.createElement('div')
    document.body.appendChild(parent)
    wrapper = mount(UiPaperclips, { props: { amount: 7 }, attachTo: parent })

    const parent_height = parent.getBoundingClientRect().height
    const root_height = wrapper.element.getBoundingClientRect().height
    wrapper.unmount()
    wrapper = undefined
    parent.remove()

    expect(parent_height).toBeCloseTo(root_height, 1)
  })

  test('keeps a 2px gap between the icon and the amount', () => {
    mountPaperclips()

    expect(computedStyleOf(wrapper, 'ui-kit-paperclips').columnGap).toBe('2px')
  })
})
