import { describe, test, expect, beforeEach } from 'vite-plus/test'
import { defineComponent, h, shallowRef } from 'vue'
import { welcomeWidthKey } from '@/views/welcome/welcome-layout'

// ── Stubs ──────────────────────────────────────────────────────────────────────

const UiIconStub = defineComponent({
  name: 'UiIcon',
  props: ['src'],
  inheritAttrs: false,
  setup(props, { attrs }) {
    return () => h('span', { 'data-testid': 'feature-card__icon', 'data-src': props.src, ...attrs })
  }
})

const CardStub = defineComponent({
  name: 'Card',
  props: ['size', 'side', 'cover_config'],
  setup(props, { slots }) {
    return () =>
      h(
        'div',
        {
          'data-testid': 'card-stub',
          'data-size': props.size,
          'data-side': props.side,
          'data-cover-pattern': props.cover_config?.pattern
        },
        slots.front?.()
      )
  }
})

// ── Import ─────────────────────────────────────────────────────────────────────

import { FeatureCard } from '@tests/support/views/welcome/sections/section-features/feature-card/feature-card'
import { SlotProbe } from '@tests/support/components/ui-kit/slot-probe/slot-probe'

// width is provided via injection so useWelcomeWidth() resolves; default desktop.
const width = shallowRef('desktop')

const defaults = {
  feature_key: 'experience',
  icon: 'paint-brush',
  cover: { theme: 'purple-500', pattern: 'diagonal-stripes', palette: 'purple' }
}

const options = (props = {}) => ({
  shallow: true,
  props: { ...defaults, ...props },
  global: {
    provide: { [welcomeWidthKey]: width },
    stubs: {
      UiIcon: UiIconStub,
      Card: CardStub
    }
  }
})

// ── Tests ──────────────────────────────────────────────────────────────────────

describe('FeatureCard', () => {
  beforeEach(() => {
    width.value = 'desktop'
  })

  // ── Structure ──────────────────────────────────────────────────────────────

  test('renders the card face element', () => {
    const card = FeatureCard.mount(options())
    expect(card.face.exists()).toBe(true)
  })

  test('renders the icon element', () => {
    const card = FeatureCard.mount(options())
    expect(card.icon.exists()).toBe(true)
  })

  // ── i18n key resolution ────────────────────────────────────────────────────

  test('renders heading text resolved from feature_key i18n key', () => {
    const card = FeatureCard.mount(options({ feature_key: 'experience' }))
    const face = card.face
    expect(face.text()).toContain('Fully Customizable')
  })

  test('renders description text resolved from feature_key i18n key', () => {
    const card = FeatureCard.mount(options({ feature_key: 'experience' }))
    const face = card.face
    expect(face.text()).toContain('Pick how your decks and cards look')
  })

  test('renders mobile card heading from i18n key', () => {
    const card = FeatureCard.mount(options({ feature_key: 'mobile', icon: 'mobile-phone' }))
    const face = card.face
    expect(face.text()).toContain('Made For Mobile')
  })

  test('renders scheduling card heading from i18n key', () => {
    const card = FeatureCard.mount(options({ feature_key: 'scheduling', icon: 'clock' }))
    const face = card.face
    expect(face.text()).toContain('Spaced Repetition')
  })

  test('renders upcoming card heading from i18n key', () => {
    const card = FeatureCard.mount(options({ feature_key: 'upcoming', icon: 'shooting-star' }))
    const face = card.face
    expect(face.text()).toContain('More On The Way')
  })

  // ── Icon prop ──────────────────────────────────────────────────────────────

  test('passes icon prop to the icon component', () => {
    const card = FeatureCard.mount(options({ icon: 'paint-brush' }))
    const icon = card.icon
    expect(icon.attributes('data-src')).toBe('paint-brush')
  })

  test('renders the icon with the cover’s palette as data-palette', () => {
    const card = FeatureCard.mount(options({ cover: { theme: 'pink-500', palette: 'pink' } }))
    const icon = card.icon
    expect(icon.attributes('data-palette')).toBe('pink')
  })

  // ── side / cover forwarding ──────────────────────────────────────────────────

  test('defaults the card side to "front" when side prop is omitted', () => {
    const card = FeatureCard.mount(options())
    expect(SlotProbe.in(card, 'card-stub').attr('data-side')).toBe('front')
  })

  test('forwards the side prop to the card', () => {
    const card = FeatureCard.mount(options({ side: 'cover' }))
    expect(SlotProbe.in(card, 'card-stub').attr('data-side')).toBe('cover')
  })

  test('forwards the cover config to the card as cover_config', () => {
    const card = FeatureCard.mount(
      options({ cover: { theme: 'purple-500', pattern: 'diagonal-stripes' } })
    )
    expect(SlotProbe.in(card, 'card-stub').attr('data-cover-pattern')).toBe('diagonal-stripes')
  })

  // The face's data-size-tier mirrors the same `size` value that drives the
  // icon/heading/description lookup maps (FACE_ROWS/ICON_SIZE/HEADING_SIZE/
  // DESCRIPTION_SIZE) — asserting the attribute proves each width tier picks a
  // distinct entry without asserting Tailwind class names directly.
  test('face data-size-tier tracks the width-derived size on desktop', () => {
    width.value = 'desktop'
    const face = FeatureCard.mount(options()).face
    expect(face.attributes('data-size-tier')).toBe('lg')
  })

  test('face data-size-tier tracks the width-derived size on tablet', () => {
    width.value = 'tablet'
    const face = FeatureCard.mount(options()).face
    expect(face.attributes('data-size-tier')).toBe('xl')
  })

  test('face data-size-tier tracks the width-derived size on mobile', () => {
    width.value = 'mobile'
    const face = FeatureCard.mount(options()).face
    expect(face.attributes('data-size-tier')).toBe('sm')
  })
})
