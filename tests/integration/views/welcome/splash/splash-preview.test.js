import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { defineComponent, h, nextTick } from 'vue'

// ── Hoisted mocks ──────────────────────────────────────────────────────────────

const { mockEmitSfx, columnState } = vi.hoisted(() => ({
  mockEmitSfx: vi.fn(),
  columnState: { from_lg: null, atLeast: null, useColumnWidth: null }
}))

vi.mock('@/layout-context/column-width', async () => {
  const { ref } = await import('vue')
  columnState.from_lg = ref(true)
  columnState.atLeast = vi.fn(() => columnState.from_lg)
  columnState.useColumnWidth = vi.fn(() => ({ atLeast: columnState.atLeast }))
  return { useColumnWidth: columnState.useColumnWidth }
})

vi.mock('@/sfx/bus', () => ({
  emitSfx: mockEmitSfx,
  emitHoverSfx: vi.fn()
}))

// ── Stubs ──────────────────────────────────────────────────────────────────────

const PinnedPreviewStub = defineComponent({
  name: 'PinnedPreview',
  props: ['cover', 'card_attributes', 'side', 'hover_lift'],
  emits: ['update:side'],
  setup(props, { emit }) {
    return () =>
      h('div', { 'data-testid': 'pinned-preview', 'data-side': props.side }, [
        h(
          'button',
          {
            'data-testid': 'pinned-preview__flip',
            onClick: () => emit('update:side', props.side === 'cover' ? 'front' : 'cover')
          },
          'Flip'
        )
      ])
  }
})

// ── Import ─────────────────────────────────────────────────────────────────────

import { SplashPreview } from '@tests/support/views/welcome/sections/hero/hero'
import { SlotProbe } from '@tests/support/components/ui-kit/slot-probe/slot-probe'

const options = { shallow: true, stubs: { PinnedPreview: PinnedPreviewStub } }

// ── Tests ──────────────────────────────────────────────────────────────────────

describe('SplashPreview', () => {
  beforeEach(() => {
    mockEmitSfx.mockClear()
    columnState.from_lg.value = true
    columnState.atLeast.mockClear()
    columnState.useColumnWidth.mockClear()
  })

  test('reads the injected content column against the lg token', () => {
    SplashPreview.mount(options)
    expect(columnState.useColumnWidth).toHaveBeenCalledWith('content')
    expect(columnState.atLeast).toHaveBeenCalledWith('--column-content-lg')
  })

  test('swaps the pinned preview for the design preview in a column below lg', () => {
    columnState.from_lg.value = false
    const splash = SplashPreview.mount(options)
    expect(SlotProbe.in(splash, 'pinned-preview').root.exists()).toBe(false)
  })

  test('brings the pinned preview back when the column reaches lg', async () => {
    columnState.from_lg.value = false
    const splash = SplashPreview.mount(options)
    columnState.from_lg.value = true
    await nextTick()
    expect(SlotProbe.in(splash, 'pinned-preview').root.exists()).toBe(true)
  })

  // ── Structure ──────────────────────────────────────────────────────────────

  test('renders the preview container', () => {
    const splash = SplashPreview.mount(options)
    expect(splash.preview.exists()).toBe(true)
  })

  test('renders the PinnedPreview component', () => {
    const splash = SplashPreview.mount(options)
    expect(SlotProbe.in(splash, 'pinned-preview').root.exists()).toBe(true)
  })

  test('preview starts on the cover side', () => {
    const splash = SplashPreview.mount(options)
    expect(SlotProbe.in(splash, 'pinned-preview').root.attributes('data-side')).toBe('cover')
  })

  // The splash preview never opts into the hover lift — only
  // deck-settings does — so it must stay static.
  test('never passes hover_lift to the pinned preview', () => {
    const splash = SplashPreview.mount(options)
    const preview = splash.pinned_preview
    expect(preview.props('hover_lift')).toBeFalsy()
  })

  // ── flipPreviewSide ───────────────────────────────────────────

  test('flipping the pinned preview side updates the side', async () => {
    const splash = SplashPreview.mount(options)
    await SlotProbe.in(splash, 'pinned-preview__flip').root.trigger('click')
    expect(SlotProbe.in(splash, 'pinned-preview').root.attributes('data-side')).toBe('front')
  })

  test('flipping the pinned preview emits nav.page-forward sfx', async () => {
    const splash = SplashPreview.mount(options)
    await SlotProbe.in(splash, 'pinned-preview__flip').root.trigger('click')
    expect(mockEmitSfx).toHaveBeenCalledWith('nav.page-forward')
  })

  test('flipping back to cover side updates the side', async () => {
    const splash = SplashPreview.mount(options)
    // Flip to front
    await SlotProbe.in(splash, 'pinned-preview__flip').root.trigger('click')
    // Flip back to cover
    await SlotProbe.in(splash, 'pinned-preview__flip').root.trigger('click')
    expect(SlotProbe.in(splash, 'pinned-preview').root.attributes('data-side')).toBe('cover')
  })

  test('each flip emits nav.page-forward sfx', async () => {
    const splash = SplashPreview.mount(options)
    await SlotProbe.in(splash, 'pinned-preview__flip').root.trigger('click')
    await SlotProbe.in(splash, 'pinned-preview__flip').root.trigger('click')
    expect(mockEmitSfx).toHaveBeenCalledTimes(2)
    expect(mockEmitSfx).toHaveBeenNthCalledWith(1, 'nav.page-forward')
    expect(mockEmitSfx).toHaveBeenNthCalledWith(2, 'nav.page-forward')
  })
})
