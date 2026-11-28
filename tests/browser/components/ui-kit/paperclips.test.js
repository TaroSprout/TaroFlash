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

  test('ink-amount recolours the amount away from the accent', () => {
    mountPaperclips({ inkAmount: true })
    const reference = document.createElement('span')
    reference.className = 'text-ink'
    document.body.appendChild(reference)

    const ink = getComputedStyle(reference).color
    reference.remove()

    expect(computedStyleOf(wrapper, 'ui-kit-paperclips__amount').color).toBe(ink)
    expect(ink).not.toBe(computedStyleOf(wrapper, 'ui-kit-paperclips').color)
  })

  test('ink-amount leaves the icon on the accent colour', () => {
    mountPaperclips({ inkAmount: true })

    expect(computedStyleOf(wrapper, 'ui-kit-paperclips__icon').color).toBe(
      computedStyleOf(wrapper, 'ui-kit-paperclips').color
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

  test('scale-icon does not change the amount text', () => {
    mountPaperclips({ scaleIcon: true, signed: true })

    expect(wrapper.find('[data-testid="ui-kit-paperclips__amount"]').text()).toBe('+12')
  })
})
