import '@/styles/main.css'

import { describe, test, expect, afterEach } from 'vite-plus/test'
import { mount } from '@vue/test-utils'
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

function styleOf(testid) {
  return getComputedStyle(wrapper.find(`[data-testid="${testid}"]`).element)
}

afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
})

describe('ui-kit/paperclips', () => {
  test('by default the amount inherits the accent colour of the root', () => {
    mountPaperclips()

    expect(styleOf('ui-kit-paperclips__amount').color).toBe(styleOf('ui-kit-paperclips').color)
  })

  test('ink-amount recolours the amount away from the accent', () => {
    mountPaperclips({ inkAmount: true })

    expect(styleOf('ui-kit-paperclips__amount').color).not.toBe(styleOf('ui-kit-paperclips').color)
  })

  test('ink-amount leaves the icon on the accent colour', () => {
    mountPaperclips({ inkAmount: true })

    expect(styleOf('ui-kit-paperclips__icon').color).toBe(styleOf('ui-kit-paperclips').color)
  })

  test('by default the icon is a fixed 16px square', () => {
    mountPaperclips()

    const style = styleOf('ui-kit-paperclips__icon')
    expect(style.width).toBe('16px')
    expect(style.height).toBe('16px')
  })

  test('scale-icon sizes the icon to the surrounding font size', () => {
    mountPaperclips({ scaleIcon: true })

    const style = styleOf('ui-kit-paperclips__icon')
    expect(style.width).toBe('40px')
    expect(style.height).toBe('40px')
  })

  test('scale-icon does not change the amount text', () => {
    mountPaperclips({ scaleIcon: true, signed: true })

    expect(wrapper.find('[data-testid="ui-kit-paperclips__amount"]').text()).toBe('+12')
  })
})
