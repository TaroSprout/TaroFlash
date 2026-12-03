import { describe, test, expect, vi } from 'vite-plus/test'
import { CheckoutFooter } from '@tests/support/components/billing/checkout-modal/checkout-footer/checkout-footer.js'

function mountFooter(props) {
  return CheckoutFooter.mount({ props, shallow: true })
}

describe('CheckoutFooter — loading', () => {
  test('loading is true while status is loading', () => {
    const wrapper = mountFooter({ status: 'loading', is_ready: true })
    expect(wrapper.button.props('loading')).toBe(true)
  })

  test('loading is true while status is confirming', () => {
    const wrapper = mountFooter({ status: 'confirming', is_ready: true })
    expect(wrapper.button.props('loading')).toBe(true)
  })

  test('loading is false while status is form', () => {
    const wrapper = mountFooter({ status: 'form', is_ready: true })
    expect(wrapper.button.props('loading')).toBe(false)
  })
})

describe('CheckoutFooter — disabled', () => {
  test('disabled when is_ready is false', () => {
    const wrapper = mountFooter({ status: 'form', is_ready: false })
    expect(wrapper.button.props('disabled')).toBe(true)
  })

  test('disabled when status is error', () => {
    const wrapper = mountFooter({ status: 'error', is_ready: true })
    expect(wrapper.button.props('disabled')).toBe(true)
  })

  test('enabled when ready and not errored', () => {
    const wrapper = mountFooter({ status: 'form', is_ready: true })
    expect(wrapper.button.props('disabled')).toBe(false)
  })
})

describe('CheckoutFooter — submit', () => {
  test('emits submit when pressed', () => {
    const wrapper = mountFooter({ status: 'form', is_ready: true })
    wrapper.button.vm.$emit('press')
    expect(wrapper.emitted('submit')).toHaveLength(1)
  })

  test('renders the submit label text', () => {
    const wrapper = CheckoutFooter.mount({
      props: { status: 'form', is_ready: true },
      shallow: true,
      global: { renderStubDefaultSlot: true }
    })
    expect(wrapper.text()).toContain('Subscribe')
  })
})
