import '@/styles/main.css'

import { describe, test, expect, afterEach } from 'vite-plus/test'
import { mount } from '@vue/test-utils'
import { computedStyleOf } from '@tests/helpers/computed-style'
import UiPaperclips from '@/components/ui-kit/paperclips.vue'

let wrapper

function mountPaperclips(props = {}, attrs = {}) {
  wrapper = mount(UiPaperclips, {
    props: { amount: 12, ...props },
    attachTo: document.body,
    attrs: { style: 'font-size: 40px', ...attrs }
  })

  return wrapper
}

afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
})

describe('ui-kit/paperclips', () => {
  function colourOfClass(class_name) {
    const probe = document.createElement('div')
    probe.className = class_name
    document.body.appendChild(probe)
    const colour = getComputedStyle(probe).color
    probe.remove()

    return colour
  }

  function mountInside(host, props = {}, attrs = {}) {
    wrapper = mount(UiPaperclips, { props: { amount: 12, ...props }, attrs, attachTo: host })

    return wrapper
  }

  test('by default the icon and amount inherit the colour around them', () => {
    const host = document.createElement('div')
    host.style.color = 'rgb(1, 2, 3)'
    document.body.appendChild(host)
    mountInside(host)

    const amount = computedStyleOf(wrapper, 'ui-kit-paperclips__amount').color
    const icon = computedStyleOf(wrapper, 'ui-kit-paperclips__icon').color
    wrapper.unmount()
    wrapper = undefined
    host.remove()

    expect(amount).toBe('rgb(1, 2, 3)')
    expect(icon).toBe('rgb(1, 2, 3)')
  })

  test('a palette paints the icon and amount the same accent text colour', () => {
    mountPaperclips({}, { 'data-palette': 'brand' })
    const host = document.createElement('div')
    host.setAttribute('data-palette', 'brand')
    host.className = 'text-(--color-accent-text)'
    document.body.appendChild(host)
    const accent_text = getComputedStyle(host).color
    host.remove()

    expect(computedStyleOf(wrapper, 'ui-kit-paperclips__amount').color).toBe(accent_text)
    expect(computedStyleOf(wrapper, 'ui-kit-paperclips__icon').color).toBe(accent_text)
  })

  test('tilts the icon counter-clockwise', () => {
    mountPaperclips()

    expect(computedStyleOf(wrapper, 'ui-kit-paperclips__icon').rotate).toBe('-12deg')
  })

  test('sizes the icon a little under the surrounding font size', () => {
    mountPaperclips()

    const style = computedStyleOf(wrapper, 'ui-kit-paperclips__icon')
    expect(style.width).toBe('35px')
    expect(style.height).toBe('35px')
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

  test('pill sits on the raised role', () => {
    mountPaperclips({ pill: true })
    const probe = document.createElement('div')
    probe.className = 'bg-raised'
    document.body.appendChild(probe)

    const raised = getComputedStyle(probe).backgroundColor
    probe.remove()

    expect(computedStyleOf(wrapper, 'ui-kit-paperclips').backgroundColor).toBe(raised)
  })

  test('pill centres the amount on the icon', () => {
    mountPaperclips({ pill: true })
    const centreOf = (testid) => {
      const rect = wrapper.find(`[data-testid="${testid}"]`).element.getBoundingClientRect()

      return rect.top + rect.height / 2
    }

    expect(centreOf('ui-kit-paperclips__amount')).toBeCloseTo(
      centreOf('ui-kit-paperclips__icon'),
      0
    )
  })

  test('a pill sets its icon and amount on the ink role, not the inherited colour', () => {
    const host = document.createElement('div')
    host.style.color = 'rgb(1, 2, 3)'
    document.body.appendChild(host)
    mountInside(host, { pill: true })
    const ink = colourOfClass('text-ink')

    expect(computedStyleOf(wrapper, 'ui-kit-paperclips__amount').color).toBe(ink)
    expect(computedStyleOf(wrapper, 'ui-kit-paperclips__icon').color).toBe(ink)
  })

  test('without pill the root has no fill', () => {
    mountPaperclips()

    expect(computedStyleOf(wrapper, 'ui-kit-paperclips').backgroundColor).toBe('rgba(0, 0, 0, 0)')
  })

  test('the skeleton fills with the skeleton role', () => {
    mountPaperclips({ amount: undefined })
    const probe = document.createElement('div')
    probe.className = 'bg-skeleton'
    document.body.appendChild(probe)

    const skeleton = getComputedStyle(probe).backgroundColor
    probe.remove()

    expect(computedStyleOf(wrapper, 'ui-kit-paperclips__skeleton').backgroundColor).toBe(skeleton)
  })
})
