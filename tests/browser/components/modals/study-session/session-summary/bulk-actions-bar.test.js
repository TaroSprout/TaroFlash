import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { mountOverlayLayers } from '@tests/helpers/overlay-layers'
import { ref, nextTick } from 'vue'
import { BulkActionsBar } from '@tests/support/views/study-session/sections/session-summary/bulk-actions-bar/bulk-actions-bar.js'
import { motionStoreStub } from '@tests/fixtures/motion'
import { mockSessionContext } from '@tests/helpers/study-session-context-mock'

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motionStoreStub() }))

vi.mock(
  '@/views/study-session/composables/study-session-context',
  () => import('@tests/helpers/study-session-context-mock')
)

function makeSummary({ selected_count = 0, all_selected = false } = {}) {
  return {
    view: {
      selected_count: ref(selected_count),
      all_selected: ref(all_selected)
    },
    dispatch: vi.fn()
  }
}

const mounted_wrappers = []

function mountBar(summary) {
  const ctx = summary ?? makeSummary()
  mockSessionContext({ view: ctx.view, dispatch: ctx.dispatch })
  const wrapper = BulkActionsBar.mount()
  mounted_wrappers.push(wrapper)
  return { wrapper, summary: ctx }
}

function hover(el) {
  el.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }))
}

beforeEach(mountOverlayLayers)

describe('BulkActionsBar (session-summary/bulk-actions-bar.vue)', () => {
  // A hovered icon-only button Teleports its tooltip label to document.body —
  // leave a stale hover mounted and it leaks into the next test.
  afterEach(() => {
    while (mounted_wrappers.length > 0) mounted_wrappers.pop().unmount()
  })

  test('renders the bar with select-all, move, and delete', () => {
    const { wrapper } = mountBar()

    expect(wrapper.bar.exists()).toBe(true)
    expect(wrapper.select_all.exists()).toBe(true)
    expect(wrapper.move.exists()).toBe(true)
    expect(wrapper.delete.exists()).toBe(true)
  })

  // Review removed the cancel button + count tag row outright — only
  // select-all/move/delete remain.
  test('does not render a cancel button or a count tag', () => {
    const { wrapper } = mountBar()

    expect(wrapper.buttons.map((button) => button.element)).toEqual([
      wrapper.select_all.element,
      wrapper.move.element,
      wrapper.delete.element
    ])
    expect(wrapper.tags).toHaveLength(0)
  })

  // ── Select all / deselect all ────────────────────────────────────────────

  test('pressing select-all dispatches toggle-select-all to the study session', async () => {
    const { wrapper, summary } = mountBar()
    await wrapper.select_all.trigger('click')

    expect(summary.dispatch).toHaveBeenCalledExactlyOnceWith({
      type: 'intent',
      intent: { kind: 'toggle-select-all' }
    })
  })

  test('select-all shows the "Deselect all" tooltip label once everything is selected', async () => {
    const { wrapper } = mountBar(makeSummary({ all_selected: true }))
    const button = wrapper.select_all
    hover(button.element)
    await nextTick()

    const tooltip = wrapper.tooltip.root.element
    expect(tooltip?.textContent).toContain('Deselect all')
  })

  // ── Move / Delete: disabled until something is selected ────

  test('move and delete are disabled when nothing is selected', () => {
    const { wrapper } = mountBar(makeSummary({ selected_count: 0 }))

    expect(wrapper.move.attributes('aria-disabled')).toBeDefined()
    expect(wrapper.delete.attributes('aria-disabled')).toBeDefined()
  })

  test('move and delete are enabled once something is selected', () => {
    const { wrapper } = mountBar(makeSummary({ selected_count: 1 }))

    expect(wrapper.move.attributes('aria-disabled')).toBeUndefined()
    expect(wrapper.delete.attributes('aria-disabled')).toBeUndefined()
  })

  test('pressing move dispatches a move of the selected cards', async () => {
    const { wrapper, summary } = mountBar(makeSummary({ selected_count: 1 }))
    await wrapper.move.trigger('click')
    expect(summary.dispatch).toHaveBeenCalledExactlyOnceWith({
      type: 'intent',
      intent: { kind: 'move-cards', target: { kind: 'selected' } }
    })
  })

  test('pressing delete dispatches a delete of the selected cards', async () => {
    const { wrapper, summary } = mountBar(makeSummary({ selected_count: 1 }))
    await wrapper.delete.trigger('click')
    expect(summary.dispatch).toHaveBeenCalledExactlyOnceWith({
      type: 'intent',
      intent: { kind: 'delete-cards', target: { kind: 'selected' } }
    })
  })
})
