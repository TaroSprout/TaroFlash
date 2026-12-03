import '@/styles/main.css'
import { describe, test, expect, vi, afterEach } from 'vite-plus/test'
import { defineComponent, h } from 'vue'
import { CardGridSkeleton } from '@tests/support/views/deck/sections/card-grid/skeleton/skeleton'
import { SlotProbe } from '@tests/support/components/ui-kit/slot-probe/slot-probe'

// Stub GSAP so card transition hooks don't error
vi.mock('gsap', () => ({ gsap: { fromTo: vi.fn(), to: vi.fn() } }))

// ── Helpers ───────────────────────────────────────────────────────────────────

// DEFAULT_COVER is module-private; assert its observable values through the
// rendered Card stub props rather than importing the constant directly.
const DEFAULT_COVER_PATTERN = 'diagonal-stripes'

const CardStub = defineComponent({
  name: 'Card',
  // Declare shimmer as Boolean so Vue coerces the bare `shimmer` attr to true
  props: {
    side: String,
    shimmer: Boolean,
    cover_config: Object
  },
  setup(props) {
    return () =>
      h('div', {
        'data-testid': 'card-stub',
        'data-side': props.side,
        'data-shimmer': String(props.shimmer),
        'data-cover-palette': props.cover_config?.palette,
        'data-cover-pattern': props.cover_config?.pattern
      })
  }
})

function mountSkeleton(props = {}) {
  return CardGridSkeleton.mount({ props, stubs: { Card: CardStub }, shallow: true })
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('CardGridSkeleton (card-grid/skeleton.vue)', () => {
  let host
  let attached

  afterEach(() => {
    attached?.unmount()
    host?.remove()
    attached = null
    host = null
  })

  // ── default props ──────────────────────────────────────────────────────────

  test('renders 40 skeleton items by default (count=40)', () => {
    const wrapper = mountSkeleton()
    expect(wrapper.items).toHaveLength(40)
  })

  test('renders count=40 Card stubs by default (one per item)', () => {
    const wrapper = mountSkeleton()
    expect(SlotProbe.every(wrapper, { block: 'card-stub' })).toHaveLength(40)
  })

  // ── count prop ─────────────────────────────────────────────────────────────

  test('renders exactly count items when count prop is provided', () => {
    const wrapper = mountSkeleton({ count: 24 })
    expect(wrapper.items).toHaveLength(24)
  })

  test('renders 1 item when count=1', () => {
    const wrapper = mountSkeleton({ count: 1 })
    expect(wrapper.items).toHaveLength(1)
  })

  // ── shimmer prop ───────────────────────────────────────────────────────────

  test('all cards have shimmer=true when shimmer prop is omitted (default true)', () => {
    const wrapper = mountSkeleton()
    const cards = wrapper.cards
    for (const card of cards) {
      expect(card.props('shimmer')).toBe(true)
    }
  })

  test('all cards have shimmer=false when shimmer=false is passed', () => {
    const wrapper = mountSkeleton({ shimmer: false })
    const cards = wrapper.cards
    for (const card of cards) {
      expect(card.props('shimmer')).toBe(false)
    }
  })

  // ── DEFAULT_COVER (no palette — neutral chrome / diagonal-stripes)

  test('each card uses DEFAULT_COVER with no palette (neutral chrome)', () => {
    const wrapper = mountSkeleton()
    const cards = SlotProbe.every(wrapper, { block: 'card-stub' })
    for (const card of cards) {
      expect(card.attr('data-cover-palette')).toBeUndefined()
    }
  })

  test('each card uses DEFAULT_COVER pattern=diagonal-stripes', () => {
    const wrapper = mountSkeleton()
    const cards = SlotProbe.every(wrapper, { block: 'card-stub' })
    for (const card of cards) {
      expect(card.attr('data-cover-pattern')).toBe(DEFAULT_COVER_PATTERN)
    }
  })

  // ── Card props ─────────────────────────────────────────────────────────────

  test('all cards are rendered at side="cover"', () => {
    const wrapper = mountSkeleton()
    for (const card of SlotProbe.every(wrapper, { block: 'card-stub' })) {
      expect(card.attr('data-side')).toBe('cover')
    }
  })

  // ── root element ───────────────────────────────────────────────────────────

  test('renders root with data-testid="card-grid-skeleton"', () => {
    const wrapper = mountSkeleton()
    expect(wrapper.root.exists()).toBe(true)
  })

  test('lays the skeleton cells out as a css grid of auto-fill columns', () => {
    host = document.createElement('div')
    host.style.width = '1000px'
    document.body.appendChild(host)
    attached = CardGridSkeleton.mount({
      shallow: true,
      attachTo: host,
      global: { stubs: { Card: CardStub } }
    })

    const style = getComputedStyle(attached.grid.element)
    expect(style.display).toBe('grid')
    expect(style.gridTemplateColumns.split(' ')).toHaveLength(5)
  })

  // ── no deckViewShellKey injection needed ──────────────────────────────────

  test('renders without any provider context (no inject dependency)', () => {
    const wrapper = mountSkeleton()
    expect(wrapper.root.exists()).toBe(true)
    expect(wrapper.items).toHaveLength(40)
  })
})
