import { describe, test, expect } from 'vite-plus/test'
import { defineComponent, h } from 'vue'
import { ReviewInboxSkeleton } from '@tests/support/views/dashboard/sections/review-inbox/skeleton/skeleton.js'
import { SlotProbe } from '@tests/support/components/ui-kit/slot-probe/slot-probe.js'

const CardStub = defineComponent({
  name: 'Card',
  props: {
    size: String,
    side: String,
    shimmer: Boolean,
    cover_config: Object
  },
  setup(props) {
    return () =>
      h('div', {
        'data-testid': 'card-stub',
        'data-size': props.size,
        'data-side': props.side,
        'data-shimmer': String(props.shimmer)
      })
  }
})

function mountSkeleton(props = {}) {
  return ReviewInboxSkeleton.mount({
    shallow: true,
    props,
    global: { stubs: { Card: CardStub } }
  })
}

describe('ReviewInboxSkeleton (views/dashboard/review-inbox/skeleton.vue)', () => {
  test('renders the root with data-testid="review-inbox-skeleton"', () => {
    const wrapper = mountSkeleton()
    expect(wrapper.root.exists()).toBe(true)
  })

  test('renders 6 item pairs by default (count=6)', () => {
    const wrapper = mountSkeleton()
    expect(wrapper.items).toHaveLength(6)
    expect(SlotProbe.every(wrapper, { block: 'card-stub' })).toHaveLength(6)
    expect(wrapper.labels).toHaveLength(6)
  })

  test('renders exactly count item pairs when count prop is provided', () => {
    const wrapper = mountSkeleton({ count: 3 })
    expect(wrapper.items).toHaveLength(3)
    expect(SlotProbe.every(wrapper, { block: 'card-stub' })).toHaveLength(3)
    expect(wrapper.labels).toHaveLength(3)
  })

  test('renders 1 item pair when count=1', () => {
    const wrapper = mountSkeleton({ count: 1 })
    expect(wrapper.items).toHaveLength(1)
  })

  test('all cards use side="cover" and shimmer=true', () => {
    const wrapper = mountSkeleton()
    for (const card of wrapper.cards) {
      expect(card.props('side')).toBe('cover')
      expect(card.props('shimmer')).toBe(true)
    }
  })

  test('every label no longer carries animate-pulse', () => {
    const wrapper = mountSkeleton()
    for (const label of wrapper.labels) {
      expect(label.classes()).not.toContain('animate-pulse')
    }
  })
})
