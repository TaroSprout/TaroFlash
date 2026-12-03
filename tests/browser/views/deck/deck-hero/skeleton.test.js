import { describe, test, expect, vi } from 'vite-plus/test'
import { defineComponent, h } from 'vue'
import { DeckHeroSkeleton } from '@tests/support/views/deck/sections/deck-hero/skeleton/skeleton'
import { SlotProbe } from '@tests/support/components/ui-kit/slot-probe/slot-probe'

vi.mock('gsap', () => ({ gsap: { fromTo: vi.fn(), to: vi.fn() } }))

// ── Stubs ─────────────────────────────────────────────────────────────────────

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
        'data-shimmer': String(props.shimmer),
        'data-cover-palette': props.cover_config?.palette,
        'data-cover-pattern': props.cover_config?.pattern
      })
  }
})

function mountSkeleton() {
  return DeckHeroSkeleton.mount({
    shallow: true,
    global: {
      stubs: { Card: CardStub }
    }
  })
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('DeckHeroSkeleton (deck-hero/skeleton.vue)', () => {
  // ── Root element ──────────────────────────────────────────────────────────

  test('renders root with data-testid="deck-hero-skeleton"', () => {
    const wrapper = mountSkeleton()
    expect(wrapper.exists).toBe(true)
  })

  test('renders the details section', () => {
    const wrapper = mountSkeleton()
    expect(wrapper.details.exists()).toBe(true)
  })

  // ── Card stub ─────────────────────────────────────────────────────────────

  test('renders exactly one Card', () => {
    const wrapper = mountSkeleton()
    expect(SlotProbe.every(wrapper, { block: 'card-stub' })).toHaveLength(1)
  })

  test('card is rendered at side="cover"', () => {
    const wrapper = mountSkeleton()
    expect(SlotProbe.in(wrapper, 'card-stub').attr('data-side')).toBe('cover')
  })

  test('card has shimmer enabled', () => {
    const wrapper = mountSkeleton()
    expect(wrapper.card.props('shimmer')).toBe(true)
  })

  // ── DEFAULT_COVER (no palette — neutral chrome / diagonal-stripes) ────────

  test('card uses DEFAULT_COVER with no palette (neutral chrome)', () => {
    const wrapper = mountSkeleton()
    expect(SlotProbe.in(wrapper, 'card-stub').attr('data-cover-palette')).toBeUndefined()
  })

  test('card uses DEFAULT_COVER pattern=diagonal-stripes', () => {
    const wrapper = mountSkeleton()
    expect(SlotProbe.in(wrapper, 'card-stub').attr('data-cover-pattern')).toBe('diagonal-stripes')
  })

  // ── Detail bars ───────────────────────────────────────────────────────────

  test('renders three placeholder detail bars', () => {
    const wrapper = mountSkeleton()
    const bars = wrapper.detail_bars
    expect(bars).toHaveLength(3)
  })

  // ── Fade retirement ───────────────────────────────────────────────────────

  test('the wrapper no longer carries animate-pulse', () => {
    const wrapper = mountSkeleton()
    expect(wrapper.classes()).not.toContain('animate-pulse')
  })
})
