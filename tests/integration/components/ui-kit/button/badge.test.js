import { describe, test, expect } from 'vite-plus/test'
import { ButtonBadge } from '@tests/support/components/ui-kit/button/badge/badge'
import { SlotProbe } from '@tests/support/components/ui-kit/slot-probe/slot-probe'

describe('ButtonBadge', () => {
  test('renders its slot content', () => {
    const wrapper = ButtonBadge.mount({
      shallow: true,
      slots: { default: '<span data-testid="custom-badge">7</span>' }
    })

    expect(SlotProbe.in(wrapper.badge, 'custom-badge').text()).toBe('7')
  })

  test('draws the overflow plus only when overflow is true', () => {
    const plain = ButtonBadge.mount({ shallow: true })
    const overflowing = ButtonBadge.mount({ shallow: true, props: { overflow: true } })

    expect(plain.badge_overflow.exists()).toBe(false)
    expect(overflowing.badge_overflow.text()).toBe('+')
  })

  test('adds the vertical modifier only when vertical', () => {
    const plain = ButtonBadge.mount({ shallow: true })
    const vertical = ButtonBadge.mount({ shallow: true, props: { vertical: true } })

    expect(plain.badge.classes()).not.toContain('btn-badge--vertical')
    expect(vertical.badge.classes()).toContain('btn-badge--vertical')
  })
})
