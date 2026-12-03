import { describe, test, expect } from 'vite-plus/test'
import { shallowMount } from '@vue/test-utils'

import UiPaperclips from '@/components/ui-kit/paperclips.vue'

describe('ui-kit/paperclips', () => {
  test('renders the bare amount when unsigned (default)', () => {
    const wrapper = shallowMount(UiPaperclips, { props: { amount: 12 } })
    expect(wrapper.find('[data-testid="ui-kit-paperclips__amount"]').text()).toBe('12')
  })

  test('renders the bare amount when signed is explicitly false', () => {
    const wrapper = shallowMount(UiPaperclips, { props: { amount: 12, signed: false } })
    expect(wrapper.find('[data-testid="ui-kit-paperclips__amount"]').text()).toBe('12')
  })

  test('renders a leading + when signed is true', () => {
    const wrapper = shallowMount(UiPaperclips, { props: { amount: 12, signed: true } })
    expect(wrapper.find('[data-testid="ui-kit-paperclips__amount"]').text()).toBe('+12')
  })

  test('groups thousands in the amount', () => {
    const wrapper = shallowMount(UiPaperclips, { props: { amount: 100078 } })
    expect(wrapper.find('[data-testid="ui-kit-paperclips__amount"]').text()).toBe('100,078')
  })

  test('groups thousands after the leading + when signed', () => {
    const wrapper = shallowMount(UiPaperclips, { props: { amount: 1500, signed: true } })
    expect(wrapper.find('[data-testid="ui-kit-paperclips__amount"]').text()).toBe('+1,500')
  })

  test('renders the icon', () => {
    const wrapper = shallowMount(UiPaperclips, { props: { amount: 12 } })
    expect(wrapper.find('[data-testid="ui-kit-paperclips__icon"]').exists()).toBe(true)
  })

  test('sets no palette of its own', () => {
    const wrapper = shallowMount(UiPaperclips, { props: { amount: 12 } })
    expect(
      wrapper.find('[data-testid="ui-kit-paperclips"]').attributes('data-palette')
    ).toBeUndefined()
  })

  test('a caller palette lands on the root', () => {
    const wrapper = shallowMount(UiPaperclips, {
      props: { amount: 12 },
      attrs: { 'data-palette': 'brand' }
    })
    expect(wrapper.find('[data-testid="ui-kit-paperclips"]').attributes('data-palette')).toBe(
      'brand'
    )
  })

  test('is not a pill by default', () => {
    const wrapper = shallowMount(UiPaperclips, { props: { amount: 12 } })
    expect(
      wrapper.find('[data-testid="ui-kit-paperclips"]').attributes('data-pill')
    ).toBeUndefined()
  })

  test('pill stamps data-pill on the root', () => {
    const wrapper = shallowMount(UiPaperclips, { props: { amount: 12, pill: true } })
    expect(wrapper.find('[data-testid="ui-kit-paperclips"]').attributes('data-pill')).toBe('true')
  })

  test('an undefined amount draws the skeleton in place of the amount', () => {
    const wrapper = shallowMount(UiPaperclips, { props: { amount: undefined } })

    expect(wrapper.find('[data-testid="ui-kit-paperclips__skeleton"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="ui-kit-paperclips__amount"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="ui-kit-paperclips"]').attributes('aria-busy')).toBe('true')
  })

  test('an undefined amount keeps the icon', () => {
    const wrapper = shallowMount(UiPaperclips, { props: { amount: undefined, pill: true } })
    expect(wrapper.find('[data-testid="ui-kit-paperclips__icon"]').exists()).toBe(true)
  })

  test('iconless drops the icon and keeps the amount', () => {
    const wrapper = shallowMount(UiPaperclips, { props: { amount: 1200, iconless: true } })
    expect(wrapper.find('[data-testid="ui-kit-paperclips__icon"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="ui-kit-paperclips__amount"]').text()).toBe('1,200')
  })

  test('a zero amount is not loading', () => {
    const wrapper = shallowMount(UiPaperclips, { props: { amount: 0 } })

    expect(wrapper.find('[data-testid="ui-kit-paperclips__amount"]').text()).toBe('0')
    expect(wrapper.find('[data-testid="ui-kit-paperclips__skeleton"]').exists()).toBe(false)
    expect(
      wrapper.find('[data-testid="ui-kit-paperclips"]').attributes('aria-busy')
    ).toBeUndefined()
  })
})
