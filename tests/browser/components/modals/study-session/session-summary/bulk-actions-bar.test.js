import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { mountOverlayLayers } from '@tests/helpers/overlay-layers'
import { mount } from '@vue/test-utils'
import { ref, nextTick } from 'vue'
import BulkActionsBar from '@/views/study-session/session-summary/bulk-actions-bar.vue'
import { motionStoreStub } from '@tests/fixtures/motion'

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motionStoreStub() }))

const { capturedSummary } = vi.hoisted(() => ({ capturedSummary: { current: null } }))

vi.mock('@/views/study-session/composables/study-session-context', () => ({
  useStudySessionContext: () => {
    const { selection, selectAll, onDeleteSelected, onMoveSelected } = capturedSummary.current

    return {
      selection: { selection, selectAll },
      writes: { summary: { onDeleteSelected, onMoveSelected } }
    }
  }
}))

function makeSummary({ is_selecting = true, selected_count = 0, all_cards_selected = false } = {}) {
  return {
    selection: {
      is_selecting: ref(is_selecting),
      selected_count: ref(selected_count),
      all_cards_selected: ref(all_cards_selected),
      exitSelection: vi.fn(),
      clearSelectedCards: vi.fn()
    },
    selectAll: vi.fn(),
    onDeleteSelected: vi.fn(),
    onMoveSelected: vi.fn()
  }
}

const mounted_wrappers = []

function mountBar(summary) {
  const ctx = summary ?? makeSummary()
  capturedSummary.current = ctx
  const wrapper = mount(BulkActionsBar)
  mounted_wrappers.push(wrapper)
  return { wrapper, summary: ctx }
}

function hover(el) {
  el.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }))
}

beforeEach(mountOverlayLayers)

describe('BulkActionsBar (session-summary/bulk-actions-bar.vue)', () => {
  beforeEach(() => {
    capturedSummary.current = null
  })

  // A hovered icon-only button Teleports its tooltip label to document.body —
  // leave a stale hover mounted and it leaks into the next test.
  afterEach(() => {
    while (mounted_wrappers.length > 0) mounted_wrappers.pop().unmount()
  })

  test('renders the bar with select-all, move, and delete', () => {
    const { wrapper } = mountBar()

    expect(wrapper.find('[data-testid="session-summary__bulk-actions"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="session-summary__bulk-actions-select-all"]').exists()).toBe(
      true
    )
    expect(wrapper.find('[data-testid="session-summary__bulk-actions-move"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="session-summary__bulk-actions-delete"]').exists()).toBe(true)
  })

  // Review removed the cancel button + count tag row outright — only
  // select-all/move/delete remain.
  test('does not render a cancel button or a count tag', () => {
    const { wrapper } = mountBar()

    expect(wrapper.find('[data-testid="session-summary__bulk-actions-cancel"]').exists()).toBe(
      false
    )
    expect(wrapper.find('[data-testid="session-summary__bulk-actions-count"]').exists()).toBe(false)
  })

  // ── Select all / deselect all ────────────────────────────────────────────

  test('pressing select-all calls selectAllSummaryCards when not everything is selected', async () => {
    const { wrapper, summary } = mountBar(makeSummary({ all_cards_selected: false }))
    await wrapper.find('[data-testid="session-summary__bulk-actions-select-all"]').trigger('click')

    expect(summary.selectAll).toHaveBeenCalledOnce()
    expect(summary.selection.clearSelectedCards).not.toHaveBeenCalled()
  })

  test('pressing select-all calls clearSelectedCards when everything is already selected', async () => {
    const { wrapper, summary } = mountBar(makeSummary({ all_cards_selected: true }))
    await wrapper.find('[data-testid="session-summary__bulk-actions-select-all"]').trigger('click')

    expect(summary.selection.clearSelectedCards).toHaveBeenCalledOnce()
    expect(summary.selectAll).not.toHaveBeenCalled()
  })

  test('select-all shows the "Deselect all" tooltip label once everything is selected', async () => {
    const { wrapper } = mountBar(makeSummary({ all_cards_selected: true }))
    const button = wrapper.find('[data-testid="session-summary__bulk-actions-select-all"]')
    hover(button.element)
    await nextTick()

    const tooltip = document.querySelector('[data-testid="ui-tooltip"]')
    expect(tooltip?.textContent).toContain('Deselect all')
  })

  // ── Move / Delete: disabled until something is selected ────

  test('move and delete are disabled when nothing is selected', () => {
    const { wrapper } = mountBar(makeSummary({ selected_count: 0 }))

    expect(
      wrapper.find('[data-testid="session-summary__bulk-actions-move"]').attributes('aria-disabled')
    ).toBeDefined()
    expect(
      wrapper
        .find('[data-testid="session-summary__bulk-actions-delete"]')
        .attributes('aria-disabled')
    ).toBeDefined()
  })

  test('move and delete are enabled once something is selected', () => {
    const { wrapper } = mountBar(makeSummary({ selected_count: 1 }))

    expect(
      wrapper.find('[data-testid="session-summary__bulk-actions-move"]').attributes('aria-disabled')
    ).toBeUndefined()
    expect(
      wrapper
        .find('[data-testid="session-summary__bulk-actions-delete"]')
        .attributes('aria-disabled')
    ).toBeUndefined()
  })

  test('pressing move calls onMoveSummarySelected', async () => {
    const { wrapper, summary } = mountBar(makeSummary({ selected_count: 1 }))
    await wrapper.find('[data-testid="session-summary__bulk-actions-move"]').trigger('click')
    expect(summary.onMoveSelected).toHaveBeenCalledOnce()
  })

  test('pressing delete calls onDeleteSummarySelected', async () => {
    const { wrapper, summary } = mountBar(makeSummary({ selected_count: 1 }))
    await wrapper.find('[data-testid="session-summary__bulk-actions-delete"]').trigger('click')
    expect(summary.onDeleteSelected).toHaveBeenCalledOnce()
  })
})
