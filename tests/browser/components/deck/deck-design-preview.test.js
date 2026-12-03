// The seam assertions below read real computed colours off a real Card, so the
// app's stylesheet has to be present — without it every colour role resolves to
// nothing and they pass vacuously.
import '@/styles/main.css'

import { describe, test, expect, beforeEach, afterEach, vi } from 'vite-plus/test'
import { defineComponent, h } from 'vue'

import { DeckDesignPreview } from '@tests/support/components/deck/deck-design-preview/deck-design-preview.js'

const CardStub = defineComponent({
  name: 'Card',
  props: [
    'side',
    'front_text',
    'back_text',
    'cover_config',
    'card_attributes',
    'face_classes',
    'cover_editing',
    'cover_image'
  ],
  emits: ['click'],
  setup(props, { emit }) {
    return () =>
      h('div', {
        'data-testid': 'card-stub',
        'data-side': props.side ?? '',
        'data-front': props.front_text ?? '',
        'data-back': props.back_text ?? '',
        onClick: () => emit('click')
      })
  }
})

const baseProps = {
  cover: { theme: 'blue-500' },
  card_attributes: { front: {}, back: {} },
  side: 'cover'
}

const stubs = { Card: CardStub }

describe('DeckPreview (presentational)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  // ── Structure ────────────────────────────────────────────────────────────────

  test('renders the preview container with a single card stub', () => {
    const preview = DeckDesignPreview.mount({ shallow: true, props: baseProps, stubs })
    expect(preview.root.exists()).toBe(true)
    expect(preview.cards).toHaveLength(1)
  })

  test('passes the active side to the card', () => {
    const preview = DeckDesignPreview.mount({
      shallow: true,
      props: { ...baseProps, side: 'front' },
      stubs
    })
    expect(preview.card.attributes('data-side')).toBe('front')
  })

  // ── preview_text — front side ──────────────────────────────────

  test('uses front_text prop when side is front', () => {
    const preview = DeckDesignPreview.mount({
      shallow: true,
      props: { ...baseProps, side: 'front', front_text: 'hello front' },
      stubs
    })
    expect(preview.card.attributes('data-front')).toBe('hello front')
  })

  test('falls back to locale placeholder when front_text is absent and side is front', () => {
    const preview = DeckDesignPreview.mount({
      shallow: true,
      props: { ...baseProps, side: 'front' },
      stubs
    })
    // The real locale resolves to "Front" (deck.settings-modal.preview.front-fallback)
    const frontAttr = preview.card.attributes('data-front')
    expect(frontAttr).not.toBe('')
    // Not empty — the component shows a non-blank fallback string
    expect(frontAttr?.length).toBeGreaterThan(0)
  })

  // ── preview_text — back side ───────────────────────────────────

  test('uses back_text prop when side is back', () => {
    const preview = DeckDesignPreview.mount({
      shallow: true,
      props: { ...baseProps, side: 'back', back_text: 'hello back' },
      stubs
    })
    expect(preview.card.attributes('data-back')).toBe('hello back')
  })

  test('falls back to locale placeholder when back_text is absent and side is back', () => {
    const preview = DeckDesignPreview.mount({
      shallow: true,
      props: { ...baseProps, side: 'back' },
      stubs
    })
    // The real locale resolves to "Back" (deck.settings-modal.preview.back-fallback)
    const backAttr = preview.card.attributes('data-back')
    expect(backAttr).not.toBe('')
    expect(backAttr?.length).toBeGreaterThan(0)
  })

  // ── cover side — no text ─────────────────────────────────────────────────────

  test('does not pass front/back text on the cover side', () => {
    const preview = DeckDesignPreview.mount({
      shallow: true,
      props: { ...baseProps, side: 'cover', front_text: 'hello front', back_text: 'hello back' },
      stubs
    })
    const card = preview.card
    expect(card.attributes('data-front')).toBe('')
    expect(card.attributes('data-back')).toBe('')
  })

  // ── cycleSide via @update:side ──────────────────────────────────

  test('clicking the card emits update:side cycling cover → front', async () => {
    const preview = DeckDesignPreview.mount({
      shallow: true,
      props: { ...baseProps, side: 'cover' },
      stubs
    })
    await preview.card.trigger('click')
    expect(preview.emitted('update:side')).toEqual([['front']])
  })

  test('clicking cycles front → back', async () => {
    const preview = DeckDesignPreview.mount({
      shallow: true,
      props: { ...baseProps, side: 'front' },
      stubs
    })
    await preview.card.trigger('click')
    expect(preview.emitted('update:side')).toEqual([['back']])
  })

  test('clicking cycles back → cover (wraps around)', async () => {
    const preview = DeckDesignPreview.mount({
      shallow: true,
      props: { ...baseProps, side: 'back' },
      stubs
    })
    await preview.card.trigger('click')
    expect(preview.emitted('update:side')).toEqual([['cover']])
  })
})

// ── cover_editing / cover_image pass-through ────────────────────────────────

describe('DeckPreview — cover_editing / cover_image pass-through', () => {
  test('forwards cover_editing to the card', () => {
    const preview = DeckDesignPreview.mount({
      shallow: true,
      props: { ...baseProps, cover_editing: true },
      stubs
    })
    const card = preview.card
    expect(card.props('cover_editing')).toBe(true)
  })

  test('forwards cover_image to the card', () => {
    const cover_image = { has_image: { value: false } }
    const preview = DeckDesignPreview.mount({
      shallow: true,
      props: { ...baseProps, cover_image },
      stubs
    })
    const card = preview.card
    // Props cross the browser-mode component boundary serialized, so identity
    // doesn't survive — compare structurally instead.
    expect(card.props('cover_image')).toEqual(cover_image)
  })

  test('cover_editing defaults to false (Boolean-prop casting) and cover_image to undefined when omitted', () => {
    const preview = DeckDesignPreview.mount({ shallow: true, props: baseProps, stubs })
    const card = preview.card
    expect(card.props('cover_editing')).toBe(false)
    expect(card.props('cover_image')).toBeUndefined()
  })
})

// ── The card's top-left seam ─────────────────────────────────────
// The seam is the hairline that separates the preview card from the decorative
// card stacked behind it. It regressed twice: first drawn in a surface-station
// role that resolved to the same white as the card's own fill (invisible — the
// two cards read as one shape), then over-corrected to the card's body-text ink
// (a rule, not a hairline). It now comes from the card's own line role, which is
// fixed across every station and mode, so these assertions run the preview
// inside each station a deck-settings modal can inherit and in dark mode.

const STATIONS = ['page', 'window', 'panel']

function mountInStation({ station, dark } = {}) {
  const host = document.createElement('div')
  if (station) host.dataset.station = station
  document.body.appendChild(host)
  if (dark) document.documentElement.dataset.mode = 'dark'

  const preview = DeckDesignPreview.mount({
    props: { ...baseProps, side: 'front', front_text: 'seam' },
    attachTo: host
  })

  return { preview, host }
}

// Resolve a colour role the same way the browser paints it, in the same DOM
// context, so the comparison is between rendered colours rather than tokens.
function roleColour(host, role) {
  const probe = document.createElement('span')
  probe.style.color = `var(${role})`
  host.appendChild(probe)
  const colour = getComputedStyle(probe).color
  probe.remove()
  return colour
}

describe('DeckPreview — the card seam is drawn in the card’s own line role', () => {
  const open = []

  afterEach(() => {
    while (open.length) {
      const { preview, host } = open.pop()
      preview.unmount()
      host.remove()
    }
    delete document.documentElement.dataset.mode
  })

  function seam(options) {
    const mounted = mountInStation(options)
    open.push(mounted)
    const face = mounted.preview.face.element
    const style = getComputedStyle(face)
    return {
      top: { colour: style.borderTopColor, width: parseFloat(style.borderTopWidth) },
      left: { colour: style.borderLeftColor, width: parseFloat(style.borderLeftWidth) },
      right_width: parseFloat(style.borderRightWidth),
      bottom_width: parseFloat(style.borderBottomWidth),
      host: mounted.host
    }
  }

  test('draws a hairline on the top and left edges only', () => {
    const { top, left, right_width, bottom_width } = seam()

    expect(top.width).toBeGreaterThan(0)
    expect(left.width).toBeGreaterThan(0)
    expect(right_width).toBe(0)
    expect(bottom_width).toBe(0)
  })

  test('paints the seam in the card line role, never the card fill or its body ink', () => {
    const { top, left, host } = seam()

    expect(top.colour).toBe(roleColour(host, '--color-card-line'))
    expect(left.colour).toBe(top.colour)
    expect(top.colour).not.toBe(roleColour(host, '--color-card'))
    expect(top.colour).not.toBe(roleColour(host, '--color-on-card'))
  })

  test.each(STATIONS)('stays visible against the card fill inside a %s station', (station) => {
    const { top, host } = seam({ station })

    expect(top.colour).toBe(roleColour(host, '--color-card-line'))
    // The first regression: the seam borrowed a station role that resolved
    // to the card's own fill, so the hairline was there but invisible.
    expect(top.colour).not.toBe(roleColour(host, '--color-card'))
  })

  test.each(STATIONS)('keeps the same seam role in dark mode on a %s station', (station) => {
    const { top, host } = seam({ station, dark: true })

    expect(top.colour).toBe(roleColour(host, '--color-card-line'))
    expect(top.colour).not.toBe(roleColour(host, '--color-card'))
    expect(top.colour).not.toBe(roleColour(host, '--color-on-card'))
  })

  test('the seam role is station-independent — the same colour in every station', () => {
    const colours = STATIONS.map((station) => seam({ station }).top.colour)
    expect(new Set(colours).size).toBe(1)
  })
})
