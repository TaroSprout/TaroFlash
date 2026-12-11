import { describe, test, expect } from 'vite-plus/test'
import { PayoutLoot } from '@tests/support/views/study-session/sections/session-payout/payout-loot/payout-loot.js'

function mountLoot(loot = []) {
  return PayoutLoot.mount({ props: { loot } })
}

describe('PayoutLoot', () => {
  test('heads the section with Loot', () => {
    const wrapper = mountLoot()

    expect(wrapper.heading.text()).toBe('Loot')
  })

  test('holds an empty grid with no loot', () => {
    const wrapper = mountLoot()

    expect(wrapper.grid.exists()).toBe(true)
    expect(wrapper.items).toEqual([])
  })

  test('shows each loot item as its power-up card with its count', () => {
    const wrapper = mountLoot([
      { key: 'grit', count: 2 },
      { key: 'redemption', count: 1 }
    ])

    expect(wrapper.items.map((item) => item.attributes('data-key'))).toEqual(['grit', 'redemption'])
    expect(wrapper.cards.map((card) => card.props('palette'))).toEqual(['orange', 'teal'])
    expect(wrapper.counts.map((count) => count.text())).toEqual(['2', '1'])
  })
})
