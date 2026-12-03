import { describe, test, expect } from 'vite-plus/test'
import { PaymentStatus } from '@tests/support/components/billing/checkout-modal/payment-status/payment-status.js'

function mountStatus(status) {
  return PaymentStatus.mount({ props: { status }, shallow: true })
}

describe('PaymentStatus', () => {
  test('shows the loading message while loading', () => {
    const wrapper = mountStatus('loading')
    expect(wrapper.loading.exists()).toBe(true)
    expect(wrapper.error.exists()).toBe(false)
  })

  test('shows the error message while errored', () => {
    const wrapper = mountStatus('error')
    expect(wrapper.error.exists()).toBe(true)
    expect(wrapper.loading.exists()).toBe(false)
  })

  test('renders nothing for form/confirming/success statuses', () => {
    for (const status of ['form', 'confirming', 'success']) {
      const wrapper = mountStatus(status)
      expect(wrapper.loading.exists()).toBe(false)
      expect(wrapper.error.exists()).toBe(false)
    }
  })
})
