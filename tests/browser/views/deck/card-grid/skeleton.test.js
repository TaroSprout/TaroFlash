import '@/styles/main.css'
import { describe, test, expect, vi, afterEach } from 'vite-plus/test'
import { shallowMount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { mountWith } from '@tests/helpers/mount'
import { computedStyleOf } from '@tests/helpers/computed-style'
import CardGridSkeleton from '@/views/deck/card-grid/skeleton.vue'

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
  return mountWith(CardGridSkeleton, { props, stubs: { Card: CardStub }, shallow: true })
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
    expect(wrapper.findAll('[data-testid="card-grid-skeleton__item"]')).toHaveLength(40)
  })

  test('renders count=40 Card stubs by default (one per item)', () => {
    const wrapper = mountSkeleton()
    expect(wrapper.findAll('[data-testid="card-stub"]')).toHaveLength(40)
  })

  // ── count prop ─────────────────────────────────────────────────────────────

  test('renders exactly count items when count prop is provided', () => {
    const wrapper = mountSkeleton({ count: 24 })
    expect(wrapper.findAll('[data-testid="card-grid-skeleton__item"]')).toHaveLength(24)
  })

  test('renders 1 item when count=1', () => {
    const wrapper = mountSkeleton({ count: 1 })
    expect(wrapper.findAll('[data-testid="card-grid-skeleton__item"]')).toHaveLength(1)
  })

  // ── shimmer prop ───────────────────────────────────────────────────────────

  test('all cards have shimmer=true when shimmer prop is omitted (default true)', () => {
    const wrapper = mountSkeleton()
    const cards = wrapper.findAllComponents(CardStub)
    for (const card of cards) {
      expect(card.props('shimmer')).toBe(true)
    }
  })

  test('all cards have shimmer=false when shimmer=false is passed', () => {
    const wrapper = mountSkeleton({ shimmer: false })
    const cards = wrapper.findAllComponents(CardStub)
    for (const card of cards) {
      expect(card.props('shimmer')).toBe(false)
    }
  })

  // ── DEFAULT_COVER (no palette — neutral chrome / diagonal-stripes)

  test('each card uses DEFAULT_COVER with no palette (neutral chrome)', () => {
    const wrapper = mountSkeleton()
    const cards = wrapper.findAll('[data-testid="card-stub"]')
    for (const card of cards) {
      expect(card.attributes('data-cover-palette')).toBeUndefined()
    }
  })

  test('each card uses DEFAULT_COVER pattern=diagonal-stripes', () => {
    const wrapper = mountSkeleton()
    const cards = wrapper.findAll('[data-testid="card-stub"]')
    for (const card of cards) {
      expect(card.attributes('data-cover-pattern')).toBe(DEFAULT_COVER_PATTERN)
    }
  })

  // ── Card props ─────────────────────────────────────────────────────────────

  test('all cards are rendered at side="cover"', () => {
    const wrapper = mountSkeleton()
    for (const card of wrapper.findAll('[data-testid="card-stub"]')) {
      expect(card.attributes('data-side')).toBe('cover')
    }
  })

  // ── root element ───────────────────────────────────────────────────────────

  test('renders root with data-testid="card-grid-skeleton"', () => {
    const wrapper = mountSkeleton()
    expect(wrapper.find('[data-testid="card-grid-skeleton"]').exists()).toBe(true)
  })

  test('lays the skeleton cells out as a css grid of auto-fill columns', () => {
    host = document.createElement('div')
    host.style.width = '1000px'
    document.body.appendChild(host)
    attached = shallowMount(CardGridSkeleton, {
      attachTo: host,
      global: { stubs: { Card: CardStub } }
    })

    const style = computedStyleOf(attached, 'card-grid-skeleton__grid')
    expect(style.display).toBe('grid')
    expect(style.gridTemplateColumns.split(' ')).toHaveLength(5)
  })

  // ── no deckViewShellKey injection needed ──────────────────────────────────

  test('renders without any provider context (no inject dependency)', () => {
    const wrapper = mountSkeleton()
    expect(wrapper.find('[data-testid="card-grid-skeleton"]').exists()).toBe(true)
    expect(wrapper.findAll('[data-testid="card-grid-skeleton__item"]')).toHaveLength(40)
  })
})
