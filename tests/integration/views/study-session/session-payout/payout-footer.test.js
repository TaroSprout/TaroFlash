import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { mountFactory } from '@tests/helpers/mount'
import PayoutFooter from '@/views/study-session/session-payout/payout-footer.vue'
import { hideFooter, revealFooter } from '@/utils/animations/payout-awards'

vi.mock('@/utils/animations/payout-awards', () => ({
  hideFooter: vi.fn(),
  revealFooter: vi.fn()
}))

vi.mock('vue-i18n', async (importOriginal) => {
  const { echoT } = await import('@tests/helpers/echo-t')
  return { ...(await importOriginal()), useI18n: () => ({ t: echoT }) }
})

const mountFooter = mountFactory(PayoutFooter, {
  has_awards: true,
  is_dealt: true,
  total_earned: 5,
  balance_before: 45,
  balance_after: 50,
  balance_settled: true
})

describe('payout-footer with awards', () => {
  test('shows the cash-out button and no close button', () => {
    const wrapper = mountFooter()

    expect(wrapper.find('[data-testid="session-payout__cash-out"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="session-payout__close"]').exists()).toBe(false)
  })

  test('the cash-out button shows the total earned', () => {
    const wrapper = mountFooter({ total_earned: 7 })

    const amount = wrapper
      .find('[data-testid="session-payout__cash-out"]')
      .find('[data-testid="ui-kit-paperclips__amount"]')
    expect(amount.text()).toBe('7')
  })

  test('pressing cash out emits cash-out and not close', async () => {
    const wrapper = mountFooter()

    await wrapper.find('[data-testid="session-payout__cash-out"]').trigger('click')

    expect(wrapper.emitted('cash-out')).toHaveLength(1)
    expect(wrapper.emitted('close')).toBeUndefined()
  })

  test('the balance line shows the before balance with the icon, and the after balance without one', () => {
    const wrapper = mountFooter({ balance_before: 45, balance_after: 50 })

    const balance = wrapper.find('[data-testid="session-payout__balance"]')
    expect(balance.findAll('[data-testid="ui-kit-paperclips__icon"]')).toHaveLength(1)
    expect(balance.find('[data-testid="ui-kit-paperclips__amount"]').text()).toBe('45')

    const after = wrapper.find('[data-testid="session-payout__balance-after"]')
    expect(after.text()).toBe('50')
    expect(after.find('[data-testid="ui-kit-paperclips__icon"]').exists()).toBe(false)
  })
})

describe('payout-footer balance settling', () => {
  test('hides the balance line while the balance is unsettled', () => {
    const wrapper = mountFooter({ balance_settled: false })

    expect(wrapper.find('[data-testid="session-payout__balance"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="session-payout__cash-out"]').exists()).toBe(true)
  })

  test('shows the balance line once the balance is settled', () => {
    const wrapper = mountFooter({ balance_settled: true })

    expect(wrapper.find('[data-testid="session-payout__balance"]').exists()).toBe(true)
  })

  test('the close button uses the payout close key', () => {
    const wrapper = mountFooter({ has_awards: false })

    expect(wrapper.find('[data-testid="session-payout__close"]').text()).toBe(
      'session-payout.close-button'
    )
  })
})

describe('payout-footer without awards', () => {
  test('shows the close button and neither the cash-out button nor the balance line', () => {
    const wrapper = mountFooter({ has_awards: false, total_earned: 0 })

    expect(wrapper.find('[data-testid="session-payout__close"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="session-payout__cash-out"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="session-payout__balance"]').exists()).toBe(false)
  })

  test('pressing close emits close and not cash-out', async () => {
    const wrapper = mountFooter({ has_awards: false })

    await wrapper.find('[data-testid="session-payout__close"]').trigger('click')

    expect(wrapper.emitted('close')).toHaveLength(1)
    expect(wrapper.emitted('cash-out')).toBeUndefined()
  })
})

describe('payout-footer reveal', () => {
  beforeEach(() => {
    hideFooter.mockReset()
    revealFooter.mockReset().mockReturnValue({ cancel: vi.fn() })
  })

  test('hides the footer on mount while the stack is not dealt', () => {
    const wrapper = mountFooter({ is_dealt: false })

    expect(hideFooter).toHaveBeenCalledWith(
      wrapper.find('[data-testid="session-payout__footer"]').element
    )
  })

  test('leaves the footer alone on mount when already dealt', () => {
    mountFooter({ is_dealt: true })

    expect(hideFooter).not.toHaveBeenCalled()
    expect(revealFooter).not.toHaveBeenCalled()
  })

  test('reveals the footer once is_dealt becomes true', async () => {
    const wrapper = mountFooter({ is_dealt: false })
    expect(revealFooter).not.toHaveBeenCalled()

    await wrapper.setProps({ is_dealt: true })

    expect(revealFooter).toHaveBeenCalledTimes(1)
    expect(revealFooter).toHaveBeenCalledWith(
      wrapper.find('[data-testid="session-payout__footer"]').element
    )
  })

  test('cancels a running reveal when unmounted', async () => {
    const cancel = vi.fn()
    revealFooter.mockReturnValue({ cancel })
    const wrapper = mountFooter({ is_dealt: false })
    await wrapper.setProps({ is_dealt: true })

    wrapper.unmount()

    expect(cancel).toHaveBeenCalledTimes(1)
  })
})
