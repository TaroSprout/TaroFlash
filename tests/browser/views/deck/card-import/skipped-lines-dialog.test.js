import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { SkippedLinesDialog } from '@tests/support/views/deck/sections/card-import/skipped-lines-dialog/skipped-lines-dialog'
import { vSfx } from '@/sfx/directive'
import { motionStoreStub } from '@tests/fixtures/motion'
import { mountOverlayLayers, removeOverlayLayers } from '@tests/helpers/overlay-layers'
import { makeOverlayContext, OVERLAY_CONTEXT_KEY } from '@tests/fixtures/overlay'

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motionStoreStub() }))

const { mockEmitSfx, mockEmitHoverSfx } = vi.hoisted(() => ({
  mockEmitSfx: vi.fn(),
  mockEmitHoverSfx: vi.fn()
}))
vi.mock('@/sfx/bus', () => ({ emitSfx: mockEmitSfx, emitHoverSfx: mockEmitHoverSfx }))

// Real dialog-card: shallowMount stubs its default slot away entirely, and
// the list of skipped lines is rendered into that slot.
function mount(lines = [], overlayOverrides = {}, options = {}) {
  return SkippedLinesDialog.mount({
    props: { lines },
    global: {
      directives: { sfx: vSfx },
      provide: { [OVERLAY_CONTEXT_KEY]: makeOverlayContext(overlayOverrides) }
    },
    ...options
  })
}

// ── Overflow geometry helper ─────────────────────────────────────────────────
// Tailwind utilities aren't compiled here, so the scroll-region scroller's own
// flex/min-h-0 can't be trusted to clip it — force real geometry directly, the
// same way scroll-region's own tests do.

let _activeWrappers = []

beforeEach(() => {
  mountOverlayLayers()
})

afterEach(() => {
  for (const w of _activeWrappers) w.unmount()
  _activeWrappers = []
  removeOverlayLayers()
})

function mountOverflowing(height = 60) {
  const lines = Array.from({ length: 40 }, (_, i) => ({ line: i + 1, text: `bad row ${i + 1}` }))
  const wrapper = mount(lines, {}, { attachTo: document.body })
  _activeWrappers.push(wrapper)

  const scroller = wrapper.scroll_region.scroller.element
  scroller.style.height = `${height}px`
  scroller.style.overflowY = 'auto'
  scroller.style.display = 'block'

  return wrapper
}

describe('card-import/skipped-lines-dialog', () => {
  test('renders one line entry per skipped line, with its number and text', () => {
    const wrapper = mount([
      { line: 3, text: 'bad row 1' },
      { line: 7, text: 'bad row 2' }
    ])
    const entries = wrapper.line_entries
    expect(entries).toHaveLength(2)
    expect(entries[0].line_number.text()).toBe('3')
    expect(entries[0].line_text.text()).toBe('bad row 1')
    expect(entries[1].line_number.text()).toBe('7')
  })

  test('renders no line entries when the list is empty', () => {
    const wrapper = mount([])
    expect(wrapper.lines).toHaveLength(0)
  })

  test('clicking the dialog-card close button routes through the overlay context dismiss', async () => {
    const dismiss = vi.fn()
    const wrapper = mount([], { dismiss })
    await wrapper.dialog_card.close.trigger('click')
    expect(dismiss).toHaveBeenCalledOnce()
  })

  test('the list renders a scroll-region handle once its lines overflow', async () => {
    const wrapper = mountOverflowing()
    const list = wrapper.list

    await expect.poll(() => wrapper.scroll_region.handle.exists()).toBe(true)
    expect(list.attributes('data-scroll')).toBe('self')
  })
})
