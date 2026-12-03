import { describe, test, expect } from 'vite-plus/test'
import { h } from 'vue'
import { SectionList } from '@tests/support/components/layout-kit/section-list/section-list'
import { SlotProbe } from '@tests/support/components/ui-kit/slot-probe/slot-probe'

describe('SectionList', () => {
  test('renders the root container', () => {
    const list = SectionList.mount({ shallow: true })
    expect(list.root.exists()).toBe(true)
  })

  test('renders the default slot content', () => {
    const list = SectionList.mount({
      shallow: true,
      slots: {
        default: () => [
          h('div', { 'data-testid': 'child-a' }),
          h('div', { 'data-testid': 'child-b' })
        ]
      }
    })
    expect(SlotProbe.in(list, 'child-a').root.exists()).toBe(true)
    expect(SlotProbe.in(list, 'child-b').root.exists()).toBe(true)
  })
})
