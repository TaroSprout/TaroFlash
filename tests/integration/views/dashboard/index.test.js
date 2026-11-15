import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { defineComponent, h, nextTick, ref } from 'vue'
import { mountWithPinia } from '@tests/helpers/mount-with-pinia'
import { flushPromises } from '@vue/test-utils'
import { slotOfKind } from '@tests/helpers/dock-slots'

// ── Hoisted mocks ─────────────────────────────────────────────────────────────

const { noticeErrorMock, mockEmitSfx, mockUseDockDeclaration } = vi.hoisted(() => ({
  noticeErrorMock: vi.fn(),
  mockEmitSfx: vi.fn(),
  mockUseDockDeclaration: vi.fn()
}))

// Reactive state shared between mock factories and tests. Created at module
// level (not inside vi.hoisted) so Vue's ref() is available.
const decksDataRef = ref([])
const decksErrorRef = ref(null)
const useAudioReaderRef = ref(false)

vi.mock('@/api/decks', () => ({
  useMemberDecksQuery: () => ({ data: decksDataRef, error: decksErrorRef }),
  // Not exercised here (DeckGrid is stubbed by name below) — only needs to
  // exist so the real deck-grid module graph (statically imported for the
  // stub-by-name resolution) can resolve this named import. That graph now
  // reaches deck-grid/delete-button.vue -> composables/deck/editor.ts, which
  // imports useDeleteDeckMutation.
  useMoveDeckMutation: () => ({ mutateAsync: () => Promise.resolve() }),
  useDeleteDeckMutation: () => ({ mutateAsync: () => Promise.resolve() }),
  useUpsertDeckMutation: () => ({ mutateAsync: () => Promise.resolve() }),
  // Same story: the actions panel's polaroid opens settings via
  // useSettingsModal, which statically imports views/settings/index.vue ->
  // tab-subscription/use-upgrade-click.ts -> composables/member/
  // subscription-actions.ts, and that imports useMemberDeckCountQuery.
  useMemberDeckCountQuery: () => ({ data: ref(0) })
}))

vi.mock('@/sfx/bus', () => ({
  emitSfx: mockEmitSfx,
  emitHoverSfx: vi.fn()
}))

vi.mock('@/composables/can', () => ({
  useCan: () => ({ useAudioReader: useAudioReaderRef })
}))

vi.mock('@/stores/notice-store', () => ({
  useNoticeStore: () => ({ error: noticeErrorMock, success: vi.fn(), warn: vi.fn() })
}))

// The real DeckGrid and DashboardActionsPanel modules are still imported (only
// their render output is stubbed below), so their own composable dependencies
// must resolve. None of this behavior is under test here — it's covered
// directly in deck-grid/index.test.js and actions-panel/index.test.js.

const { dashboardRoute, routerStub } = vi.hoisted(() => {
  const route = { name: 'dashboard', params: {} }
  return { dashboardRoute: route, routerStub: { push: vi.fn(), currentRoute: { value: route } } }
})

vi.mock('vue-router', () => ({
  useRouter: () => routerStub,
  useRoute: () => dashboardRoute
}))

vi.mock('@/components/dock/declarations', async (importOriginal) => ({
  ...(await importOriginal()),
  useDockDeclaration: mockUseDockDeclaration
}))

vi.mock('@/composables/deck/actions', () => ({
  useDeckActions: () => ({ createDeck: vi.fn() })
}))

vi.mock('@/composables/deck/settings-modal', () => ({
  useDeckSettingsModal: () => ({ open: vi.fn() })
}))

vi.mock('@/composables/ui/media-query', () => ({
  useMediaQuery: () => ({ value: false }),
  useMatchMedia: () => ref(true)
}))

vi.mock('@/composables/storage/local-ref', () => ({
  useLocalRef: (_key, default_value) => ref(default_value)
}))

vi.mock('@/stores/member', () => ({
  useMemberStore: () => ({ display_name: 'Test User', description: '', cover: {} })
}))

vi.mock('@/views/study-session/composables/study-modal', () => ({
  useStudyModal: () => ({ start: vi.fn() })
}))

// ── Stubs ─────────────────────────────────────────────────────────────────────

const DashboardSkeletonStub = defineComponent({
  name: 'DashboardSkeleton',
  setup: () => () => h('div', { 'data-testid': 'dashboard-skeleton-stub' })
})

const DashboardShellStub = defineComponent({
  name: 'DashboardShell',
  setup(_props, { slots }) {
    return () => h('div', { 'data-testid': 'dashboard-shell' }, [slots.left?.(), slots.right?.()])
  }
})

const DashboardActionsPanelStub = defineComponent({
  name: 'DashboardActionsPanel',
  props: ['due_decks', 'editing_decks'],
  emits: ['toggle-edit-decks'],
  setup(props, { emit }) {
    return () =>
      h('div', {
        'data-testid': 'dashboard-actions-panel',
        'data-due-count': props.due_decks.length,
        'data-editing-decks': String(!!props.editing_decks),
        onClick: () => emit('toggle-edit-decks')
      })
  }
})

const DashboardSectionStub = defineComponent({
  name: 'DashboardSection',
  props: ['label'],
  setup(props, { slots }) {
    return () =>
      h('section', { 'data-testid': 'dashboard-section', 'data-label': props.label }, [
        slots.subheader?.(),
        slots.default?.()
      ])
  }
})

const ReviewInboxStub = defineComponent({
  name: 'ReviewInbox',
  props: ['due_decks'],
  setup(props) {
    return () =>
      h('div', { 'data-testid': 'review-inbox', 'data-deck-count': props.due_decks.length })
  }
})

const DeckGridStub = defineComponent({
  name: 'DeckGrid',
  props: ['decks', 'editing'],
  emits: ['rearrange'],
  setup(props, { emit }) {
    return () =>
      h('div', {
        'data-testid': 'deck-grid',
        'data-deck-count': props.decks.length,
        'data-editing': String(!!props.editing),
        onContextmenu: () => emit('rearrange')
      })
  }
})

const DeckGridSortOptionsStub = defineComponent({
  name: 'DeckGridSortOptions',
  props: ['selected'],
  emits: ['select'],
  setup(props) {
    return () =>
      h('div', { 'data-testid': 'deck-grid-sort-options', 'data-selected': props.selected })
  }
})

const AudioReaderSectionStub = defineComponent({
  name: 'AudioReaderSection',
  setup() {
    return () => h('div', { 'data-testid': 'audio-reader-section' })
  }
})

const DashboardTipCardStub = defineComponent({
  name: 'DashboardTipCard',
  setup: () => () => h('div', { 'data-testid': 'dashboard-tip-card-stub' })
})

// ── Component import (after mocks) ────────────────────────────────────────────

import DashboardIndex from '@/views/dashboard/index.vue'

// ── Fixtures ──────────────────────────────────────────────────────────────────

function makeDeck(id, { due_count = 0, rank = id, created_at, updated_at, pending = false } = {}) {
  return { id, title: `Deck ${id}`, due_count, rank, created_at, updated_at, pending }
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function mountDashboard() {
  return mountWithPinia(DashboardIndex, {
    stubs: {
      DashboardSkeleton: DashboardSkeletonStub,
      DashboardShell: DashboardShellStub,
      DashboardActionsPanel: DashboardActionsPanelStub,
      DashboardSection: DashboardSectionStub,
      ReviewInbox: ReviewInboxStub,
      DeckGrid: DeckGridStub,
      DeckGridSortOptions: DeckGridSortOptionsStub,
      AudioReaderSection: AudioReaderSectionStub,
      DashboardTipCard: DashboardTipCardStub
    }
  })
}

// ── Tests ─────────────────────────────────────────────────────────────────────

beforeEach(() => {
  mockUseDockDeclaration.mockClear()
  decksDataRef.value = []
  decksErrorRef.value = null
  useAudioReaderRef.value = false
  vi.clearAllMocks()
})

describe('DashboardIndex — deck ordering', () => {
  test('sorts decks by rank ascending before passing to DeckGrid', () => {
    decksDataRef.value = [
      makeDeck(3, { rank: 30 }),
      makeDeck(1, { rank: 10 }),
      makeDeck(2, { rank: 20 })
    ]
    const wrapper = mountDashboard()
    expect(
      wrapper
        .findComponent(DeckGridStub)
        .props('decks')
        .map((d) => d.id)
    ).toEqual([1, 2, 3])
  })

  test('sorts decks by created_at descending when sort-options emits date-created', async () => {
    decksDataRef.value = [
      makeDeck(1, { created_at: '2026-01-01' }),
      makeDeck(2, { created_at: '2026-03-01' }),
      makeDeck(3, { created_at: '2026-02-01' })
    ]
    const wrapper = mountDashboard()
    wrapper.findComponent(DeckGridSortOptionsStub).vm.$emit('select', 'date-created')
    await wrapper.vm.$nextTick()

    expect(
      wrapper
        .findComponent(DeckGridStub)
        .props('decks')
        .map((d) => d.id)
    ).toEqual([2, 3, 1])
  })

  test('sorts decks by updated_at descending when sort-options emits last-updated', async () => {
    decksDataRef.value = [
      makeDeck(1, { updated_at: '2026-01-01' }),
      makeDeck(2, { updated_at: '2026-03-01' }),
      makeDeck(3, { updated_at: '2026-02-01' })
    ]
    const wrapper = mountDashboard()
    wrapper.findComponent(DeckGridSortOptionsStub).vm.$emit('select', 'last-updated')
    await wrapper.vm.$nextTick()

    expect(
      wrapper
        .findComponent(DeckGridStub)
        .props('decks')
        .map((d) => d.id)
    ).toEqual([2, 3, 1])
  })
})

describe('DashboardIndex — pending decks always sort last', () => {
  test('a pending deck sits after every settled deck under rank sort, regardless of its own rank', () => {
    decksDataRef.value = [
      makeDeck(1, { rank: 10 }),
      makeDeck(2, { rank: 20, pending: true }),
      makeDeck(3, { rank: 30 })
    ]
    const wrapper = mountDashboard()
    expect(
      wrapper
        .findComponent(DeckGridStub)
        .props('decks')
        .map((d) => d.id)
    ).toEqual([1, 3, 2])
  })

  test('a pending deck sits last under date-created sort too, regardless of its own created_at', async () => {
    decksDataRef.value = [
      makeDeck(1, { created_at: '2026-01-01' }),
      makeDeck(2, { created_at: '2026-05-01', pending: true }),
      makeDeck(3, { created_at: '2026-02-01' })
    ]
    const wrapper = mountDashboard()
    wrapper.findComponent(DeckGridSortOptionsStub).vm.$emit('select', 'date-created')
    await wrapper.vm.$nextTick()

    expect(
      wrapper
        .findComponent(DeckGridStub)
        .props('decks')
        .map((d) => d.id)
    ).toEqual([3, 1, 2])
  })

  test('a pending deck still sits last while in edit mode (custom/rank sort)', async () => {
    decksDataRef.value = [makeDeck(1, { rank: 10, pending: true }), makeDeck(2, { rank: 20 })]
    const wrapper = mountDashboard()
    await wrapper.find('[data-testid="dashboard-actions-panel"]').trigger('click')

    expect(
      wrapper
        .findComponent(DeckGridStub)
        .props('decks')
        .map((d) => d.id)
    ).toEqual([2, 1])
  })

  test('multiple pending decks all land after the settled ones', () => {
    decksDataRef.value = [
      makeDeck(1, { rank: 10, pending: true }),
      makeDeck(2, { rank: 20 }),
      makeDeck(3, { rank: 5, pending: true })
    ]
    const wrapper = mountDashboard()
    const ids = wrapper
      .findComponent(DeckGridStub)
      .props('decks')
      .map((d) => d.id)
    expect(ids.at(-1)).not.toBe(2)
    expect(ids.indexOf(2)).toBe(0)
  })
})

describe('DashboardIndex — edit mode forces rank order', () => {
  test('entering edit mode reorders the grid to rank ascending regardless of the chosen sort, and leaving restores it', async () => {
    decksDataRef.value = [
      makeDeck(3, { rank: 30, created_at: '2026-03-01' }),
      makeDeck(1, { rank: 10, created_at: '2026-01-01' }),
      makeDeck(2, { rank: 20, created_at: '2026-02-01' })
    ]
    const wrapper = mountDashboard()

    wrapper.findComponent(DeckGridSortOptionsStub).vm.$emit('select', 'date-created')
    await wrapper.vm.$nextTick()
    expect(
      wrapper
        .findComponent(DeckGridStub)
        .props('decks')
        .map((d) => d.id)
    ).toEqual([3, 2, 1])

    await wrapper.find('[data-testid="dashboard-actions-panel"]').trigger('click')
    expect(
      wrapper
        .findComponent(DeckGridStub)
        .props('decks')
        .map((d) => d.id)
    ).toEqual([1, 2, 3])

    await wrapper.find('[data-testid="dashboard-actions-panel"]').trigger('click')
    expect(
      wrapper
        .findComponent(DeckGridStub)
        .props('decks')
        .map((d) => d.id)
    ).toEqual([3, 2, 1])
  })
})

describe('DashboardIndex — edit-decks toggle', () => {
  test('editing_decks starts false and is forwarded to deck-grid as editing', () => {
    const wrapper = mountDashboard()
    expect(wrapper.findComponent(DeckGridStub).props('editing')).toBe(false)
  })

  test('toggle-edit-decks from the actions panel flips editing on, and again flips it off', async () => {
    const wrapper = mountDashboard()
    await wrapper.find('[data-testid="dashboard-actions-panel"]').trigger('click')
    expect(wrapper.findComponent(DeckGridStub).props('editing')).toBe(true)

    await wrapper.find('[data-testid="dashboard-actions-panel"]').trigger('click')
    expect(wrapper.findComponent(DeckGridStub).props('editing')).toBe(false)
  })

  test('emits dialog.open sfx when editing_decks flips true, and dialog.close when it flips false', async () => {
    const wrapper = mountDashboard()
    await wrapper.find('[data-testid="dashboard-actions-panel"]').trigger('click')
    expect(mockEmitSfx).toHaveBeenCalledWith('dialog.open')

    mockEmitSfx.mockClear()
    await wrapper.find('[data-testid="dashboard-actions-panel"]').trigger('click')
    expect(mockEmitSfx).toHaveBeenCalledWith('dialog.close')
  })
})

describe('DashboardIndex — edit-decks dock mode', () => {
  function pressEsc() {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    return flushPromises()
  }

  test('Esc leaves edit mode and plays dialog.close', async () => {
    const wrapper = mountDashboard()
    await wrapper.find('[data-testid="dashboard-actions-panel"]').trigger('click')
    expect(wrapper.findComponent(DeckGridStub).props('editing')).toBe(true)
    mockEmitSfx.mockClear()

    await pressEsc()

    expect(wrapper.findComponent(DeckGridStub).props('editing')).toBe(false)
    expect(mockEmitSfx).toHaveBeenCalledWith('dialog.close')
    wrapper.unmount()
  })

  test('Esc outside edit mode does nothing', async () => {
    const wrapper = mountDashboard()

    await pressEsc()

    expect(wrapper.findComponent(DeckGridStub).props('editing')).toBe(false)
    expect(mockEmitSfx).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  test('unmounting while editing is silent', async () => {
    const wrapper = mountDashboard()
    await wrapper.find('[data-testid="dashboard-actions-panel"]').trigger('click')
    mockEmitSfx.mockClear()

    wrapper.unmount()

    expect(mockEmitSfx).not.toHaveBeenCalled()
  })
})

describe('DashboardIndex — rearrange wiring', () => {
  test('selecting Rearrange while not editing enters edit mode', async () => {
    const wrapper = mountDashboard()
    expect(wrapper.findComponent(DeckGridStub).props('editing')).toBe(false)

    await wrapper.find('[data-testid="deck-grid"]').trigger('contextmenu')

    expect(wrapper.findComponent(DeckGridStub).props('editing')).toBe(true)
  })

  test('selecting Rearrange while ALREADY editing does not toggle editing off', async () => {
    const wrapper = mountDashboard()
    await wrapper.find('[data-testid="dashboard-actions-panel"]').trigger('click')
    expect(wrapper.findComponent(DeckGridStub).props('editing')).toBe(true)

    await wrapper.find('[data-testid="deck-grid"]').trigger('contextmenu')

    expect(wrapper.findComponent(DeckGridStub).props('editing')).toBe(true)
  })
})

describe('DashboardIndex — due decks derivation', () => {
  test('passes only decks with due_count > 0 to actions-panel and review-inbox', () => {
    decksDataRef.value = [
      makeDeck(1, { due_count: 3 }),
      makeDeck(2, { due_count: 0 }),
      makeDeck(3, { due_count: 1 })
    ]
    const wrapper = mountDashboard()
    expect(wrapper.findComponent(DashboardActionsPanelStub).props('due_decks')).toHaveLength(2)
    expect(wrapper.findComponent(ReviewInboxStub).props('due_decks')).toHaveLength(2)
  })

  test('sorts due decks by due_count descending', () => {
    decksDataRef.value = [
      makeDeck(1, { due_count: 2 }),
      makeDeck(2, { due_count: 9 }),
      makeDeck(3, { due_count: 5 })
    ]
    const wrapper = mountDashboard()
    const ids = wrapper
      .findComponent(ReviewInboxStub)
      .props('due_decks')
      .map((d) => d.id)
    expect(ids).toEqual([2, 3, 1])
  })
})

describe('DashboardIndex — review-inbox visibility', () => {
  test('review-inbox section is rendered when there are due decks', () => {
    decksDataRef.value = [makeDeck(1, { due_count: 3 })]
    const wrapper = mountDashboard()
    expect(wrapper.find('[data-testid="review-inbox"]').exists()).toBe(true)
  })

  test('review-inbox section is not rendered when there are no due decks', () => {
    decksDataRef.value = [makeDeck(1, { due_count: 0 })]
    const wrapper = mountDashboard()
    expect(wrapper.find('[data-testid="review-inbox"]').exists()).toBe(false)
  })
})

describe('DashboardIndex — deck-grid sort options in the all-decks subheader', () => {
  test('renders the sort-options component inside the all-decks dashboard-section subheader', () => {
    const wrapper = mountDashboard()
    const sections = wrapper.findAllComponents(DashboardSectionStub)
    const allSection = sections.find((s) => s.props('label') === 'All Decks')
    expect(allSection.find('[data-testid="deck-grid-sort-options"]').exists()).toBe(true)
  })
})

describe('DashboardIndex — audio-reader-section gated on useAudioReader', () => {
  test('renders audio-reader-section when useAudioReader is true', () => {
    useAudioReaderRef.value = true
    const wrapper = mountDashboard()
    expect(wrapper.find('[data-testid="audio-reader-section"]').exists()).toBe(true)
  })

  test('does not render audio-reader-section when useAudioReader is false', () => {
    useAudioReaderRef.value = false
    const wrapper = mountDashboard()
    expect(wrapper.find('[data-testid="audio-reader-section"]').exists()).toBe(false)
  })
})

describe('DashboardIndex — decks error watch', () => {
  test('calls notice.error when decks query returns an error', async () => {
    mountDashboard()
    decksErrorRef.value = { message: 'Network error' }
    await Promise.resolve()
    expect(noticeErrorMock).toHaveBeenCalledWith("Couldn't load your decks. Please try again.")
  })
})

describe('DashboardIndex — skeleton gating', () => {
  test('renders dashboard-skeleton while useMemberDecksQuery data is undefined', () => {
    decksDataRef.value = undefined
    const wrapper = mountDashboard()
    expect(wrapper.find('[data-testid="dashboard-skeleton-stub"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="dashboard"]').exists()).toBe(false)
  })

  test('switches to real content once data resolves', async () => {
    decksDataRef.value = undefined
    const wrapper = mountDashboard()
    expect(wrapper.find('[data-testid="dashboard-skeleton-stub"]').exists()).toBe(true)

    decksDataRef.value = [makeDeck(1)]
    await wrapper.vm.$nextTick()

    expect(wrapper.find('[data-testid="dashboard-skeleton-stub"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="dashboard"]').exists()).toBe(true)
  })

  test('stays on dashboard-skeleton when the decks query errors before ever resolving data', async () => {
    decksDataRef.value = undefined
    const wrapper = mountDashboard()

    decksErrorRef.value = { message: 'Network error' }
    await Promise.resolve()

    expect(noticeErrorMock).toHaveBeenCalledWith("Couldn't load your decks. Please try again.")
    expect(wrapper.find('[data-testid="dashboard-skeleton-stub"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="dashboard"]').exists()).toBe(false)
  })
})

describe('DashboardIndex — left column layout', () => {
  test('renders dashboard-tip-card below dashboard-actions-panel in the left slot', () => {
    const wrapper = mountDashboard()
    const left = wrapper.find('[data-testid="dashboard-shell"]')
    expect(left.find('[data-testid="dashboard-actions-panel"]').exists()).toBe(true)
    expect(left.find('[data-testid="dashboard-tip-card-stub"]').exists()).toBe(true)
  })
})

describe('DashboardIndex — dock declaration', () => {
  function dashboardDeclaration() {
    const declarations = mockUseDockDeclaration.mock.calls.map(([declare]) => declare())

    return declarations.find((declaration) => slotOfKind(declaration?.bottom_dock ?? [], 'more'))
  }

  const mainKey = (declaration) => slotOfKind(declaration.bottom_dock, 'key').key

  test('the main key is badged with the total due cards', () => {
    decksDataRef.value = [makeDeck(1, { due_count: 3 }), makeDeck(2, { due_count: 2 })]
    mountDashboard()

    expect(mainKey(dashboardDeclaration()).badge).toBe(5)
  })

  test('the main key is the loading study key while the decks query has no data', () => {
    decksDataRef.value = undefined
    mountDashboard()

    const key = mainKey(dashboardDeclaration())

    expect(key.loading).toBe(true)
    expect(key.disabled).toBe(true)
  })

  test('the main key becomes New Deck once the loaded list is empty', () => {
    decksDataRef.value = []
    mountDashboard()

    const key = mainKey(dashboardDeclaration())

    expect(key.loading).toBeUndefined()
    expect(key.icon).toBe('card-add')
  })

  test('Edit Decks is disabled when there are no decks', () => {
    decksDataRef.value = []
    mountDashboard()

    const more = slotOfKind(dashboardDeclaration().bottom_dock, 'more')

    expect(more.items[1].disabled).toBe(true)
  })

  test('Edit Decks in the More menu enters edit mode', async () => {
    decksDataRef.value = [makeDeck(1)]
    const wrapper = mountDashboard()
    const more = slotOfKind(dashboardDeclaration().bottom_dock, 'more')
    expect(wrapper.findComponent(DeckGridStub).props('editing')).toBe(false)

    more.items[1].onPick()
    await nextTick()

    expect(wrapper.findComponent(DeckGridStub).props('editing')).toBe(true)
  })
})
