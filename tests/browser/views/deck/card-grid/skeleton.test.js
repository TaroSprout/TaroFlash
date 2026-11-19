import '@/styles/main.css'
import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { shallowMount } from '@vue/test-utils'
import { defineComponent, h, nextTick, shallowRef } from 'vue'
import { mountWith } from '@tests/helpers/mount'
import { computedStyleOf } from '@tests/helpers/computed-style'
import CardGridSkeleton from '@/views/deck/card-grid/skeleton.vue'

const { layoutAnswer } = vi.hoisted(() => ({ layoutAnswer: { current: null } }))
vi.mock('@/layout-context/context', async (importOriginal) => ({
  ...(await importOriginal()),
  useLayoutContext: () => ({ answer: layoutAnswer.current })
}))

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

// skeleton.vue accepts size/shimmer/count as props directly (no injection)
function mountSkeleton(props = {}) {
  return mountWith(CardGridSkeleton, { props, stubs: { Card: CardStub }, shallow: true })
}

// ── Tests ─────────────────────────────────────────────────────────────────────

beforeEach(() => {
  layoutAnswer.current = shallowRef({ layout_mode: 'desktop' })
})

describe('CardGridSkeleton (card-grid/skeleton.vue)', () => {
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

  // ── size prop drives grid_style columns ──────────────────────
  // XL_CARD_WIDTH=260, CARD_SCALE: base=0.65, md=0.85, xl=1

  test('grid style uses 169px columns for size="base"', () => {
    const wrapper = mountSkeleton({ size: 'base' })
    expect(wrapper.find('[data-testid="card-grid-skeleton__grid"]').attributes('style')).toContain(
      'grid-template-columns: repeat(auto-fill, 169px)'
    )
  })

  test('grid style uses 221px columns for size="md" (default)', () => {
    const wrapper = mountSkeleton()
    expect(wrapper.find('[data-testid="card-grid-skeleton__grid"]').attributes('style')).toContain(
      'grid-template-columns: repeat(auto-fill, 221px)'
    )
  })

  test('grid style uses 260px columns for size="xl"', () => {
    const wrapper = mountSkeleton({ size: 'xl' })
    expect(wrapper.find('[data-testid="card-grid-skeleton__grid"]').attributes('style')).toContain(
      'grid-template-columns: repeat(auto-fill, 260px)'
    )
  })

  // ── size prop drives gap scaling ─────────────────────────────
  // gap = 8 * card_scale: base=5.2px, md=6.8px, xl=8px

  test('gap is 5.2px for size="base" (8 * 0.65)', () => {
    const wrapper = mountSkeleton({ size: 'base' })
    expect(wrapper.find('[data-testid="card-grid-skeleton__grid"]').attributes('style')).toContain(
      'gap: 5.2px'
    )
  })

  test('gap is 6.8px for size="md" (8 * 0.85)', () => {
    const wrapper = mountSkeleton()
    expect(wrapper.find('[data-testid="card-grid-skeleton__grid"]').attributes('style')).toContain(
      'gap: 6.8px'
    )
  })

  test('gap is 8px for size="xl" (8 * 1)', () => {
    const wrapper = mountSkeleton({ size: 'xl' })
    expect(wrapper.find('[data-testid="card-grid-skeleton__grid"]').attributes('style')).toContain(
      'gap: 8px'
    )
  })

  // ── no deckViewShellKey injection needed ──────────────────────────────────

  test('renders without any provider context (no inject dependency)', () => {
    // skeleton.vue reads size from its own prop, not from deckViewShellKey inject
    const wrapper = mountSkeleton()
    expect(wrapper.find('[data-testid="card-grid-skeleton"]').exists()).toBe(true)
    expect(wrapper.findAll('[data-testid="card-grid-skeleton__item"]')).toHaveLength(40)
  })

  describe('grid alignment from the layout mode', () => {
    let host

    function mountAttached(props = {}) {
      host = document.createElement('div')
      host.style.width = '1000px'
      document.body.appendChild(host)

      return shallowMount(CardGridSkeleton, {
        props,
        attachTo: host,
        global: { stubs: { Card: CardStub } }
      })
    }

    function justify(wrapper) {
      return computedStyleOf(wrapper, 'card-grid-skeleton__grid').justifyContent
    }

    afterEach(() => host?.remove())

    test('centers the grid in a desktop layout', () => {
      expect(justify(mountAttached())).toBe('center')
    })

    test('start-aligns the grid in a side-dock layout', () => {
      layoutAnswer.current.value = { layout_mode: 'side-dock' }
      expect(justify(mountAttached())).toBe('flex-start')
    })

    test('re-aligns when the layout mode changes', async () => {
      const wrapper = mountAttached()
      expect(justify(wrapper)).toBe('center')

      layoutAnswer.current.value = { layout_mode: 'side-dock' }
      await nextTick()

      expect(justify(wrapper)).toBe('flex-start')
    })

    test('centers before the layout answer exists', () => {
      layoutAnswer.current.value = null
      expect(justify(mountAttached())).toBe('center')
    })
  })
})
