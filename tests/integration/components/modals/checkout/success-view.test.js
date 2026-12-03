import { describe, test, expect } from 'vite-plus/test'
import { SuccessView } from '@tests/support/components/billing/checkout-modal/success-view/success-view.js'

describe('SuccessView', () => {
  test('renders the success heading and message', () => {
    const wrapper = SuccessView.mount({ shallow: true })
    expect(wrapper.success.exists()).toBe(true)
    expect(wrapper.success_heading.exists()).toBe(true)
    expect(wrapper.success_message.exists()).toBe(true)
  })
})
