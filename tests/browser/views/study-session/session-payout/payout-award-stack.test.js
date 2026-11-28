import '@/styles/main.css'

import { describe, test, expect, vi, afterEach } from 'vite-plus/test'
import { mount } from '@vue/test-utils'
import { createTestingPinia } from '@pinia/testing'
import { computedStyleOf } from '@tests/helpers/computed-style'
import PayoutAwardStack from '@/views/study-session/session-payout/payout-award-stack.vue'

let wrapper

function mountStack(props = {}) {
  wrapper = mount(PayoutAwardStack, {
    props: {
      awards: [{ key: 'base', label_key: 'session-summary.earnings.heading', amount: 3 }],
      is_dealt: false,
      ...props
    },
    global: { plugins: [createTestingPinia({ createSpy: vi.fn, stubActions: false })] },
    attachTo: document.body
  })

  return computedStyleOf(wrapper, 'session-payout__award-base')
}

afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
})

describe('payout-award-stack card states', () => {
  test('an undealt card is invisible', () => {
    const style = mountStack()

    expect(style.opacity).toBe('0')
  })

  test('a dealt card is fully visible', () => {
    const style = mountStack({ is_dealt: true })

    expect(style.opacity).toBe('1')
  })
})
