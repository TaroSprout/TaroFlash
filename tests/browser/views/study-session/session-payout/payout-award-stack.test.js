import '@/styles/main.css'

import { describe, test, expect, vi, afterEach } from 'vite-plus/test'
import { createTestingPinia } from '@pinia/testing'
import { mountFactory } from '@tests/helpers/mount'
import { computedStyleOf } from '@tests/helpers/computed-style'
import PayoutAwardStack from '@/views/study-session/session-payout/payout-award-stack.vue'

let wrapper

const stackFactory = mountFactory(
  PayoutAwardStack,
  { awards: [{ key: 'study.pass_clip', amount: 3 }], is_dealt: false },
  {
    global: { plugins: [createTestingPinia({ createSpy: vi.fn, stubActions: false })] },
    attachTo: document.body
  }
)

function mountStack(props = {}) {
  wrapper = stackFactory(props)

  return computedStyleOf(wrapper, 'session-payout__award-study.pass_clip')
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
