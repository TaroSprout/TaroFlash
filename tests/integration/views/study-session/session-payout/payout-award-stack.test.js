import { describe, test, expect } from 'vite-plus/test'
import { mount } from '@vue/test-utils'
import PayoutAwardStack from '@/views/study-session/session-payout/payout-award-stack.vue'

const BASE = { key: 'base', label_key: 'session-summary.earnings.heading', amount: 3 }
const BONUS = { key: 'bonus', label_key: 'session-summary.earnings.bonus-label', amount: 2 }

function mountStack(props = {}) {
  return mount(PayoutAwardStack, {
    props: { awards: [BASE, BONUS], is_dealt: false, is_cashing: false, ...props }
  })
}

function transitionDelay(wrapper, key) {
  return wrapper.find(`[data-testid="session-payout__award-${key}"]`).element.style.transitionDelay
}

describe('payout-award-stack', () => {
  test('renders nothing when there are no awards', () => {
    const wrapper = mountStack({ awards: [] })

    expect(wrapper.find('[data-testid="session-payout__awards"]').exists()).toBe(false)
  })

  test('renders one card per award with its label and amount', () => {
    const wrapper = mountStack()

    const base = wrapper.find('[data-testid="session-payout__award-base"]')
    const bonus = wrapper.find('[data-testid="session-payout__award-bonus"]')
    expect(base.text()).toContain('Paperclips Earned')
    expect(base.find('[data-testid="ui-kit-paperclips__amount"]').text()).toBe('3')
    expect(bonus.text()).toContain('Difficulty Bonus')
    expect(bonus.find('[data-testid="ui-kit-paperclips__amount"]').text()).toBe('2')
  })

  test('renders only the awards it is given', () => {
    const wrapper = mountStack({ awards: [BONUS] })

    expect(wrapper.find('[data-testid="session-payout__award-base"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="session-payout__award-bonus"]').exists()).toBe(true)
  })

  test('stacks cards in award order via z-index', () => {
    const wrapper = mountStack()

    const z = (key) =>
      wrapper.find(`[data-testid="session-payout__award-${key}"]`).element.style.zIndex
    expect(z('base')).toBe('0')
    expect(z('bonus')).toBe('1')
  })

  test('staggers the deal by 200ms per card once dealt', () => {
    const wrapper = mountStack({ is_dealt: true })

    expect(transitionDelay(wrapper, 'base')).toBe('0ms')
    expect(transitionDelay(wrapper, 'bonus')).toBe('200ms')
  })

  test('has no stagger before the deal', () => {
    const wrapper = mountStack({ is_dealt: false })

    expect(transitionDelay(wrapper, 'bonus')).toBe('0ms')
  })

  test('the dealt, undealt, and cashing states render distinct card classes', async () => {
    const wrapper = mountStack({ is_dealt: false })
    const card = () =>
      wrapper.find('[data-testid="session-payout__award-base"]').classes().join(' ')

    const undealt = card()
    await wrapper.setProps({ is_dealt: true })
    const dealt = card()
    await wrapper.setProps({ is_cashing: true })
    const cashing = card()

    expect(new Set([undealt, dealt, cashing]).size).toBe(3)
  })
})
