import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { mountWith } from '@tests/helpers/mount'
import { defineComponent, h, nextTick } from 'vue'

// ── Hoisted mocks ──────────────────────────────────────────────────────────────

const { mockEmitSfx, columnState } = vi.hoisted(() => ({
  mockEmitSfx: vi.fn(),
  columnState: { from_lg: null, atLeast: null, useColumnWidth: null }
}))

vi.mock('@/composables/ui/column-width', async () => {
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

import SplashPreview from '@/views/welcome/splash/splash-preview.vue'

// ── Mount helper ───────────────────────────────────────────────────────────────

function mountSplashPreview() {
  return mountWith(SplashPreview, { shallow: true, stubs: { PinnedPreview: PinnedPreviewStub } })
}

// ── Tests ──────────────────────────────────────────────────────────────────────

describe('SplashPreview', () => {
  beforeEach(() => {
    mockEmitSfx.mockClear()
    columnState.from_lg.value = true
    columnState.atLeast.mockClear()
    columnState.useColumnWidth.mockClear()
  })

  test('measures its own content column against the lg token', () => {
    const wrapper = mountSplashPreview()
    expect(columnState.useColumnWidth).toHaveBeenCalledWith(expect.anything(), 'content')
    expect(columnState.useColumnWidth.mock.calls[0][0].value).toBe(wrapper.element)
    expect(columnState.atLeast).toHaveBeenCalledWith('--column-content-lg')
  })

  test('swaps the pinned preview for the design preview in a column below lg', () => {
    columnState.from_lg.value = false
    const wrapper = mountSplashPreview()
    expect(wrapper.find('[data-testid="pinned-preview"]').exists()).toBe(false)
  })

  test('brings the pinned preview back when the column reaches lg', async () => {
    columnState.from_lg.value = false
    const wrapper = mountSplashPreview()
    columnState.from_lg.value = true
    await nextTick()
    expect(wrapper.find('[data-testid="pinned-preview"]').exists()).toBe(true)
  })

  // ── Structure ──────────────────────────────────────────────────────────────

  test('renders the preview container', () => {
    const wrapper = mountSplashPreview()
    expect(wrapper.find('[data-testid="welcome-hero__preview"]').exists()).toBe(true)
  })

  test('renders the PinnedPreview component', () => {
    const wrapper = mountSplashPreview()
    expect(wrapper.find('[data-testid="pinned-preview"]').exists()).toBe(true)
  })

  test('preview starts on the cover side', () => {
    const wrapper = mountSplashPreview()
    expect(wrapper.find('[data-testid="pinned-preview"]').attributes('data-side')).toBe('cover')
  })

  // The splash preview never opts into the hover lift — only
  // deck-settings does — so it must stay static.
  test('never passes hover_lift to the pinned preview', () => {
    const wrapper = mountSplashPreview()
    const preview = wrapper.findComponent({ name: 'PinnedPreview' })
    expect(preview.props('hover_lift')).toBeFalsy()
  })

  // ── flipPreviewSide ───────────────────────────────────────────

  test('flipping the pinned preview side updates the side', async () => {
    const wrapper = mountSplashPreview()
    await wrapper.find('[data-testid="pinned-preview__flip"]').trigger('click')
    expect(wrapper.find('[data-testid="pinned-preview"]').attributes('data-side')).toBe('front')
  })

  test('flipping the pinned preview emits nav.page-forward sfx', async () => {
    const wrapper = mountSplashPreview()
    await wrapper.find('[data-testid="pinned-preview__flip"]').trigger('click')
    expect(mockEmitSfx).toHaveBeenCalledWith('nav.page-forward')
  })

  test('flipping back to cover side updates the side', async () => {
    const wrapper = mountSplashPreview()
    // Flip to front
    await wrapper.find('[data-testid="pinned-preview__flip"]').trigger('click')
    // Flip back to cover
    await wrapper.find('[data-testid="pinned-preview__flip"]').trigger('click')
    expect(wrapper.find('[data-testid="pinned-preview"]').attributes('data-side')).toBe('cover')
  })

  test('each flip emits nav.page-forward sfx', async () => {
    const wrapper = mountSplashPreview()
    await wrapper.find('[data-testid="pinned-preview__flip"]').trigger('click')
    await wrapper.find('[data-testid="pinned-preview__flip"]').trigger('click')
    expect(mockEmitSfx).toHaveBeenCalledTimes(2)
    expect(mockEmitSfx).toHaveBeenNthCalledWith(1, 'nav.page-forward')
    expect(mockEmitSfx).toHaveBeenNthCalledWith(2, 'nav.page-forward')
  })
})
