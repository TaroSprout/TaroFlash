import '@/styles/main.css'

import { describe, test, expect, afterEach } from 'vite-plus/test'
import { RewardCard } from '@tests/support/components/rewards/reward-card/reward-card.js'

let card

function shadowOf(style = {}) {
  card = RewardCard.mount({
    props: { finish: 'plain', label: 'Card label', front: false },
    attrs: { 'data-palette': 'teal', style: { '--card-shadow-depth': '4px', ...style } },
    attachTo: document.body
  })

  return getComputedStyle(card.face.element).boxShadow
}

afterEach(() => {
  card?.unmount()
  card = undefined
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
