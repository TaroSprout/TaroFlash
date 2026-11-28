import { describe, test, expect, vi } from 'vite-plus/test'
import { mountFactory } from '@tests/helpers/mount'
import { testidEl } from '@tests/helpers/testid-el'
import PayoutAwardStack from '@/views/study-session/session-payout/payout-award-stack.vue'

vi.mock('vue-i18n', async (importOriginal) => {
  const { echoT } = await import('@tests/helpers/echo-t')
  return { ...(await importOriginal()), useI18n: () => ({ t: echoT }) }
})

const BASE = { key: 'base', label_key: 'session-summary.earnings.heading', amount: 3 }
const BONUS = { key: 'bonus', label_key: 'session-summary.earnings.bonus-label', amount: 2 }

const mountStack = mountFactory(PayoutAwardStack, {
  awards: [BASE, BONUS],
  is_dealt: false,
  is_cashing: false
})

describe('payout-award-stack', () => {
  test('renders nothing when there are no awards', () => {
    const wrapper = mountStack({ awards: [] })

    expect(wrapper.find('[data-testid="session-payout__awards"]').exists()).toBe(false)
  })

  test('renders one card per award with its label and amount', () => {
    const wrapper = mountStack()

    const base = testidEl(wrapper, 'session-payout__award-base')
    const bonus = testidEl(wrapper, 'session-payout__award-bonus')
    expect(base.text()).toContain(BASE.label_key)
    expect(testidEl(base, 'ui-kit-paperclips__amount').text()).toBe('3')
    expect(bonus.text()).toContain(BONUS.label_key)
    expect(testidEl(bonus, 'ui-kit-paperclips__amount').text()).toBe('2')
  })

  test('renders only the awards it is given', () => {
    const wrapper = mountStack({ awards: [BONUS] })

    expect(wrapper.find('[data-testid="session-payout__award-base"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="session-payout__award-bonus"]').exists()).toBe(true)
  })

  test('stacks cards in award order via z-index', () => {
    const wrapper = mountStack()

    expect(testidEl(wrapper, 'session-payout__award-base').element.style.zIndex).toBe('0')
    expect(testidEl(wrapper, 'session-payout__award-bonus').element.style.zIndex).toBe('1')
  })

  test('staggers the deal by 200ms per card once dealt', () => {
    const wrapper = mountStack({ is_dealt: true })

    expect(testidEl(wrapper, 'session-payout__award-base').element.style.transitionDelay).toBe(
      '0ms'
    )
    expect(testidEl(wrapper, 'session-payout__award-bonus').element.style.transitionDelay).toBe(
      '200ms'
    )
  })

  test('has no stagger before the deal', () => {
    const wrapper = mountStack({ is_dealt: false })

    expect(testidEl(wrapper, 'session-payout__award-bonus').element.style.transitionDelay).toBe(
      '0ms'
    )
  })
})
