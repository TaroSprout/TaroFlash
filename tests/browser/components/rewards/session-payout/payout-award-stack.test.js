import '@/styles/main.css'

import { describe, test, expect, vi, afterEach } from 'vite-plus/test'
import { createTestingPinia } from '@pinia/testing'
import { PayoutAwardStack } from '@tests/support/components/rewards/session-payout/payout-award-stack/payout-award-stack.js'

let stack

const STACK_PROPS = { awards: [{ key: 'study.session_score', amount: 3 }], is_dealt: false }
const pinia = createTestingPinia({ createSpy: vi.fn, stubActions: false })

function mountStack(props = {}) {
  stack = PayoutAwardStack.mount({
    props: { ...STACK_PROPS, ...props },
    global: { plugins: [pinia] },
    attachTo: document.body
  })

  return getComputedStyle(stack.award('study.session_score').element)
}

afterEach(() => {
  stack?.unmount()
  stack = undefined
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
