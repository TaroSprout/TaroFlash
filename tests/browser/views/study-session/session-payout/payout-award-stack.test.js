import '@/styles/main.css'

import { describe, test, expect, afterEach } from 'vite-plus/test'
import { mount } from '@vue/test-utils'
import { computedStyleOf } from '@tests/helpers/computed-style'
import PayoutAwardStack from '@/views/study-session/session-payout/payout-award-stack.vue'

let wrapper

function mountStack(props = {}) {
  wrapper = mount(PayoutAwardStack, {
    props: {
      awards: [{ key: 'base', label_key: 'session-summary.earnings.heading', amount: 3 }],
      is_dealt: false,
      is_cashing: false,
      ...props
    },
    attachTo: document.body
  })

  return computedStyleOf(wrapper, 'session-payout__award-base')
}

afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
})

describe('payout-award-stack card states', () => {
  test('an undealt card is invisible and sits 1rem below its resting place', () => {
    const style = mountStack()

    expect(style.opacity).toBe('0')
    expect(style.translate).toBe('0px 16px')
  })

  test('a dealt card is fully visible at its resting place', () => {
    const style = mountStack({ is_dealt: true })

    expect(style.opacity).toBe('1')
    expect(style.translate).toBe('0px')
  })

  test('a cashing card is invisible and lifts 1rem above its resting place', () => {
    const style = mountStack({ is_dealt: false, is_cashing: true })

    expect(style.opacity).toBe('0')
    expect(style.translate).toBe('0px -16px')
  })
})
