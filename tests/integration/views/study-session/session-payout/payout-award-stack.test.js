import { describe, test, expect, vi } from 'vite-plus/test'
import { mountWith } from '@tests/helpers/mount'
import { testidEl } from '@tests/helpers/testid-el'
import PayoutAwardStack from '@/views/study-session/session-payout/payout-award-stack.vue'

vi.mock('vue-i18n', async (importOriginal) => ({
  ...(await importOriginal()),
  useI18n: () => ({ t: (key, params) => (params ? `${key}:${JSON.stringify(params)}` : key) })
}))

const BASE = { key: 'base', label_key: 'session-summary.earnings.heading', amount: 3 }
const BONUS = { key: 'bonus', label_key: 'session-summary.earnings.bonus-label', amount: 2 }

function mountStack(props = {}) {
  return mountWith(PayoutAwardStack, {
    props: { awards: [BASE, BONUS], is_dealt: false, is_cashing: false, ...props }
  })
}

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

  test('the undealt, dealt, and cashing states each pin their own card classes', async () => {
    const wrapper = mountStack({ is_dealt: false })
    const classes = () => testidEl(wrapper, 'session-payout__award-base').classes()

    expect(classes()).toEqual(expect.arrayContaining(['opacity-0', 'translate-y-4']))

    await wrapper.setProps({ is_dealt: true })
    expect(classes()).toEqual(expect.arrayContaining(['opacity-100', 'translate-y-0']))
    expect(classes()).not.toContain('opacity-0')

    await wrapper.setProps({ is_cashing: true })
    expect(classes()).toEqual(expect.arrayContaining(['opacity-0', '-translate-y-4']))
    expect(classes()).not.toContain('opacity-100')
  })
})
