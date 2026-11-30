import '@/styles/main.css'

import { describe, test, expect, afterEach } from 'vite-plus/test'
import { mount } from '@vue/test-utils'
import { computedStyleOf } from '@tests/helpers/computed-style'
import RewardCard from '@/components/rewards/reward-card/index.vue'

let wrapper

function shadowOf(style = {}) {
  wrapper = mount(RewardCard, {
    props: { finish: 'plain', label: 'Card label', front: false },
    attrs: { 'data-palette': 'teal', style: { '--card-shadow-depth': '4px', ...style } },
    attachTo: document.body
  })

  return computedStyleOf(wrapper, 'reward-card__face').boxShadow
}

afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
})

describe('reward-card shadow', () => {
  test('a flat card casts its shadow at its full depth', () => {
    expect(shadowOf()).toMatch(/4px 4px 0px 0px$/)
  })

  test('the shadow shortens on the side the card leans toward', () => {
    expect(shadowOf({ '--card-lean-x': '0.5', '--card-lean-y': '-0.5' })).toMatch(
      /2px 6px 0px 0px$/
    )
  })

  test('a card with no depth casts no shadow, however it leans', () => {
    expect(shadowOf({ '--card-shadow-depth': '0px', '--card-lean-x': '-1' })).toMatch(
      /0px 0px 0px 0px$/
    )
  })
})
