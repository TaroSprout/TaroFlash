import { describe, test, expect } from 'vite-plus/test'
import { ResetPasswordSuccess } from '@tests/support/views/welcome/sections/reset-password/success/success'

describe('ResetPasswordSuccess (reset-password/success.vue)', () => {
  test('renders the success container', () => {
    const success = ResetPasswordSuccess.mount()
    expect(success.success.exists()).toBe(true)
  })

  test('renders the party-popper icon', () => {
    const success = ResetPasswordSuccess.mount()
    const icon = success.icon.root
    expect(icon.attributes('alt')).toBe('party-popper')
  })

  test('renders the success heading', () => {
    const success = ResetPasswordSuccess.mount()
    expect(success.heading.exists()).toBe(true)
  })

  test('renders the success message', () => {
    const success = ResetPasswordSuccess.mount()
    expect(success.message.exists()).toBe(true)
  })
})
