import { describe, test, expect } from 'vite-plus/test'
import { Paperclips } from '@tests/support/components/ui-kit/paperclips/paperclips'

describe('ui-kit/paperclips', () => {
  test('renders the bare amount when unsigned (default)', () => {
    const wrapper = Paperclips.mount({ shallow: true, props: { amount: 12 } })
    expect(wrapper.amount.text()).toBe('12')
  })

  test('renders the bare amount when signed is explicitly false', () => {
    const wrapper = Paperclips.mount({ shallow: true, props: { amount: 12, signed: false } })
    expect(wrapper.amount.text()).toBe('12')
  })

  test('renders a leading + when signed is true', () => {
    const wrapper = Paperclips.mount({ shallow: true, props: { amount: 12, signed: true } })
    expect(wrapper.amount.text()).toBe('+12')
  })

  test('groups thousands in the amount', () => {
    const wrapper = Paperclips.mount({ shallow: true, props: { amount: 100078 } })
    expect(wrapper.amount.text()).toBe('100,078')
  })

  test('groups thousands after the leading + when signed', () => {
    const wrapper = Paperclips.mount({ shallow: true, props: { amount: 1500, signed: true } })
    expect(wrapper.amount.text()).toBe('+1,500')
  })

  test('renders the icon', () => {
    const wrapper = Paperclips.mount({ shallow: true, props: { amount: 12 } })
    expect(wrapper.icon.exists()).toBe(true)
  })

  test('sets no palette of its own', () => {
    const wrapper = Paperclips.mount({ shallow: true, props: { amount: 12 } })
    expect(wrapper.attr('data-palette')).toBeUndefined()
  })

  test('a caller palette lands on the root', () => {
    const wrapper = Paperclips.mount({
      shallow: true,
      props: { amount: 12 },
      attrs: { 'data-palette': 'brand' }
    })
    expect(wrapper.attr('data-palette')).toBe('brand')
  })

  test('is not a pill by default', () => {
    const wrapper = Paperclips.mount({ shallow: true, props: { amount: 12 } })
    expect(wrapper.attr('data-pill')).toBeUndefined()
  })

  test('pill stamps data-pill on the root', () => {
    const wrapper = Paperclips.mount({ shallow: true, props: { amount: 12, pill: true } })
    expect(wrapper.attr('data-pill')).toBe('true')
  })

  test('an undefined amount draws the skeleton in place of the amount', () => {
    const wrapper = Paperclips.mount({ shallow: true, props: { amount: undefined } })

    expect(wrapper.skeleton.exists()).toBe(true)
    expect(wrapper.amount.exists()).toBe(false)
    expect(wrapper.attr('aria-busy')).toBe('true')
  })

  test('an undefined amount keeps the icon', () => {
    const wrapper = Paperclips.mount({ shallow: true, props: { amount: undefined, pill: true } })
    expect(wrapper.icon.exists()).toBe(true)
  })

  test('iconless drops the icon and keeps the amount', () => {
    const wrapper = Paperclips.mount({ shallow: true, props: { amount: 1200, iconless: true } })
    expect(wrapper.icon.exists()).toBe(false)
    expect(wrapper.amount.text()).toBe('1,200')
  })

  test('a zero amount is not loading', () => {
    const wrapper = Paperclips.mount({ shallow: true, props: { amount: 0 } })

    expect(wrapper.amount.text()).toBe('0')
    expect(wrapper.skeleton.exists()).toBe(false)
    expect(wrapper.attr('aria-busy')).toBeUndefined()
  })
})
