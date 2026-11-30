import { describe, test, expect } from 'vite-plus/test'
import { shallowMount } from '@vue/test-utils'
import ButtonBadge from '@/components/ui-kit/button/badge.vue'

const badge = (wrapper) => wrapper.get('[data-testid="ui-kit-button__badge"]')

describe('ButtonBadge', () => {
  test('renders its slot content', () => {
    const wrapper = shallowMount(ButtonBadge, {
      slots: { default: '<span data-testid="custom-badge">7</span>' }
    })

    expect(badge(wrapper).get('[data-testid="custom-badge"]').text()).toBe('7')
  })

  test('draws the overflow plus only when overflow is true', () => {
    const plain = shallowMount(ButtonBadge, {})
    const overflowing = shallowMount(ButtonBadge, { props: { overflow: true } })

    expect(plain.find('[data-testid="ui-kit-button__badge-overflow"]').exists()).toBe(false)
    expect(overflowing.get('[data-testid="ui-kit-button__badge-overflow"]').text()).toBe('+')
  })

  test('adds the vertical modifier only when vertical', () => {
    const plain = shallowMount(ButtonBadge, {})
    const vertical = shallowMount(ButtonBadge, { props: { vertical: true } })

    expect(badge(plain).classes()).not.toContain('btn-badge--vertical')
    expect(badge(vertical).classes()).toContain('btn-badge--vertical')
  })
})
