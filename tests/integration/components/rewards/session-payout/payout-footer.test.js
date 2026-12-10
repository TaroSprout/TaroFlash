import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { PayoutFooter } from '@tests/support/components/rewards/session-payout/payout-footer/payout-footer.js'
import { hideFooter } from '@/utils/animations/payout-awards'

vi.mock('@/utils/animations/payout-awards', () => ({
  hideFooter: vi.fn()
}))

vi.mock('vue-i18n', async (importOriginal) => {
  const { echoT } = await import('@tests/helpers/echo-t')
  return { ...(await importOriginal()), useI18n: () => ({ t: echoT }) }
})

const FOOTER_PROPS = {
  is_dealt: true,
  total_earned: 5,
  balance: { before: 45, after: 50 }
}

function mountFooter(props = {}) {
  return PayoutFooter.mount({ props: { ...FOOTER_PROPS, ...props } })
}

describe('payout-footer', () => {
  test('shows the cash-out button', () => {
    const footer = mountFooter()

    expect(footer.cash_out.exists()).toBe(true)
  })

  test('the cash-out button shows the total earned', () => {
    const footer = mountFooter({ total_earned: 7 })

    const amount = footer.cash_out_amount
    expect(amount.text()).toBe('7')
  })

  test('pressing cash out emits cash-out', async () => {
    const footer = mountFooter()

    await footer.cash_out.trigger('click')

    expect(footer.emitted('cash-out')).toHaveLength(1)
  })

  test('the balance line shows the before balance with the icon, and the after balance without one', () => {
    const footer = mountFooter({ balance: { before: 45, after: 50 } })

    const balance = footer.balance_paperclips
    expect(balance.icons).toHaveLength(1)
    expect(balance.amount.text()).toBe('45')

    const after = footer.balance_after
    expect(after.text()).toBe('50')
    expect(footer.balance_after_paperclips.icon.exists()).toBe(false)
  })

  test('the after balance groups thousands like the before balance', () => {
    const footer = mountFooter({ balance: { before: 97723, after: 97727 } })

    const after = footer.balance_after
    expect(after.text()).toBe('97,727')
  })
})

describe('payout-footer balance line', () => {
  test('shows the balance line once the balance is known', () => {
    const footer = mountFooter()

    expect(footer.balance.exists()).toBe(true)
  })

  test('hides only the balance line while the balance is unknown', () => {
    const footer = mountFooter({ balance: null })

    expect(footer.balance.exists()).toBe(false)
    expect(footer.cash_out.exists()).toBe(true)
    expect(footer.cash_out_amount.text()).toBe('5')
  })

  test('shows the balance line once a late balance arrives', async () => {
    const footer = mountFooter({ balance: null })

    await footer.setProps({ balance: { before: 45, after: 50 } })

    expect(footer.balance_paperclips.amount.text()).toBe('45')
    expect(footer.balance_after.text()).toBe('50')
  })
})

describe('payout-footer hide', () => {
  beforeEach(() => {
    hideFooter.mockReset()
  })

  test('hides the footer on mount while the stack is not dealt', () => {
    const footer = mountFooter({ is_dealt: false })

    expect(hideFooter).toHaveBeenCalledWith(footer.footer.element)
  })

  test('leaves the footer alone on mount when already dealt', () => {
    mountFooter({ is_dealt: true })

    expect(hideFooter).not.toHaveBeenCalled()
  })
})

describe('payout-footer cash-out chip', () => {
  test('wraps the total earned in the chip', () => {
    const footer = mountFooter({ total_earned: 7 })

    const chip = footer.cash_out_chip_amount
    expect(chip.text()).toBe('7')
  })
})
