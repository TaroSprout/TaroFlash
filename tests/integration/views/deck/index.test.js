import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { shallowMount } from '@vue/test-utils'
import { page } from 'vite-plus/test/browser/context'
import '@/styles/main.css'
import { defineComponent, h, ref, computed, isRef } from 'vue'
import { createTestingPinia } from '@pinia/testing'

const {
  useDeckQueryMock,
  useCardListControllerMock,
  useDeckViewShellMock,
  useCardSearchMock,
  useCardSortMock
} = vi.hoisted(() => ({
  useDeckQueryMock: vi.fn(),
  useCardListControllerMock: vi.fn(),
  useDeckViewShellMock: vi.fn(),
  useCardSearchMock: vi.fn(),
  useCardSortMock: vi.fn()
}))

const { mockNotice } = vi.hoisted(() => ({
  mockNotice: { error: vi.fn(), success: vi.fn(), warn: vi.fn() }
}))

const { mockUseDockDeclaration } = vi.hoisted(() => ({ mockUseDockDeclaration: vi.fn() }))

const { routerStub } = vi.hoisted(() => ({
  routerStub: { push: vi.fn(), currentRoute: { value: { name: 'deck' } } }
}))

const { layoutModeRef, mockOpenDockPopover } = vi.hoisted(() => ({
  layoutModeRef: { value: 'side-dock' },
  mockOpenDockPopover: vi.fn()
}))

vi.mock('@/layout-context/context', async (importOriginal) => {
  const actual = await importOriginal()
  const { computed } = await import('vue')
  return {
    ...actual,
    useLayoutContext: () => ({
      answer: computed(() => ({ layout_mode: layoutModeRef.value }))
    }),
    useDockGeometry: () => ({ geometry: computed(() => null), previous: computed(() => null) })
  }
})
vi.mock('@/composables/dock/popovers', async (importOriginal) => ({
  ...(await importOriginal()),
  openDockPopover: mockOpenDockPopover
}))
vi.mock('vue-router', async (importOriginal) => ({
  ...(await importOriginal()),
  useRouter: () => routerStub
}))
vi.mock('@/composables/dock/declarations', async (importOriginal) => ({
  ...(await importOriginal()),
  useDockDeclaration: mockUseDockDeclaration
}))
vi.mock('@/stores/notice-store', () => ({ useNoticeStore: () => mockNotice }))

// card-face-uploader (reached statically via mode-stack → list-item-card) now
// imports useCan, which pulls useMemberDeckCountQuery from this barrel. The
// edit/import panes (mode-stack → modes.ts) are also statically bundled
// now (no more defineAsyncComponent boundary), so their own deck/actions and
// deck/editor composables pull useUpsertDeckMutation and useDeleteDeckMutation
// from this same barrel too — the mock must expose all of it or ESM linking of
// the graph fails.
vi.mock('@/api/decks', async (importOriginal) => ({
  ...(await importOriginal()),
  useDeckQuery: useDeckQueryMock,
  useMemberDeckCountQuery: () => ({ data: { value: 0 }, refresh: vi.fn() }),
  useMemberDecksQuery: () => ({ data: { value: [] }, refresh: vi.fn() }),
  useUpsertDeckMutation: () => ({ mutate: vi.fn(), mutateAsync: vi.fn() }),
  useDeleteDeckMutation: () => ({ mutate: vi.fn(), mutateAsync: vi.fn() })
}))
vi.mock('@/views/deck/composables/list-controller', () => ({
  cardEditorKey: Symbol('cardEditor'),
  useCardListController: useCardListControllerMock
}))
vi.mock('@/views/deck/composables/view-shell', () => ({
  deckViewShellKey: Symbol('deckViewShell'),
  useDeckViewShell: useDeckViewShellMock
}))
vi.mock('@/views/deck/composables/card-search', () => ({
  cardSearchKey: Symbol('cardSearch'),
  useCardSearch: useCardSearchMock
}))
vi.mock('@/views/deck/composables/card-sort', () => ({
  useCardSort: useCardSortMock
}))
// deck-view now provides useCardImport too — it pulls a Pinia mutation, which
// this shallow-mount test never wires up, so stub the whole submodule.
const { hasCardsRef } = vi.hoisted(() => ({ hasCardsRef: { value: false } }))
vi.mock('@/views/deck/composables/card-import', () => ({
  cardImportKey: Symbol('cardImport'),
  useCardImport: () => ({
    cards: ref([]),
    is_expanded: ref(true),
    importing: ref(false),
    has_cards: hasCardsRef
  })
}))
// deck-view now provides useMobileCardEditor too — it pulls the overlay store
// via useOverlay(), which needs an active Pinia this shallow-mount test never
// wires up, so stub the whole submodule.
vi.mock('@/views/deck/mobile-editor/use-mobile-card-editor', () => ({
  mobileCardEditorKey: Symbol('mobileCardEditor'),
  useMobileCardEditor: () => ({
    side: ref('front'),
    cards: ref([]),
    current: computed(() => undefined),
    index: computed(() => -1),
    is_open: ref(false),
    has_prev: ref(false),
    has_next: ref(false),
    has_image: ref(false),
    image_controls: ref(null),
    card_attributes: computed(() => ({})),
    saving: ref(false),
    open_at: vi.fn(),
    openNewCard: vi.fn(),
    close: vi.fn(),
    onClosed: vi.fn(),
    flip: vi.fn(),
    prev: vi.fn(),
    next: vi.fn(),
    update: vi.fn(),
    moveCard: vi.fn(),
    deleteCard: vi.fn()
  })
}))

import { slotOfKind } from '@tests/helpers/dock-slots'
import DeckView from '@/views/deck/deck-view.vue'

const DeckShellStub = defineComponent({
  name: 'DeckShell',
  setup:
    (_props, { slots }) =>
    () =>
      h('div', { 'data-testid': 'deck-shell-stub' }, [slots.hero?.(), slots.main?.()])
})

const DeckHeroStub = defineComponent({
  name: 'DeckHero',
  setup: () => () => h('div', { 'data-testid': 'deck-hero-stub' })
})
const ModeToolbarStub = defineComponent({
  name: 'ModeToolbar',
  setup: () => () => h('div', { 'data-testid': 'mode-toolbar-stub' })
})
const ModeStackStub = defineComponent({
  name: 'ModeStack',
  setup: () => () => h('div', { 'data-testid': 'mode-stack-stub' })
})
const CardGridSkeletonStub = defineComponent({
  name: 'CardGridSkeleton',
  setup: () => () => h('div', { 'data-testid': 'card-grid-skeleton-stub' })
})

const CardGridEmptyStub = defineComponent({
  name: 'CardGridEmpty',
  setup: () => () => h('div', { 'data-testid': 'card-grid-empty-stub' })
})

const ModeToolbarSkeletonStub = defineComponent({
  name: 'ModeToolbarSkeleton',
  setup: () => () => h('div', { 'data-testid': 'mode-toolbar-skeleton-stub' })
})

const DeckSkeletonStub = defineComponent({
  name: 'DeckSkeleton',
  setup: () => () => h('div', { 'data-testid': 'deck-skeleton-stub' })
})

const DeckHeroStubWithProps = defineComponent({
  name: 'DeckHero',
  props: ['deck', 'imageUrl', 'hideActions'],
  setup: (props) => () =>
    h('div', { 'data-testid': 'deck-hero-stub', 'data-hide-actions': String(props.hideActions) })
})

function makeShell(mode = 'view') {
  const sort_by = ref('default')

  return {
    mode: ref(mode),
    is_view: ref(mode === 'view'),
    is_rearranging: ref(false),
    sort_by,
    setSortBy: vi.fn((key) => (sort_by.value = key))
  }
}

function makeEditor({ cards = [], isLoading = false } = {}) {
  return {
    list: { all_cards: computed(() => cards) },
    isLoading: ref(isLoading)
  }
}

function makeDeckQuery(deck, error = null) {
  return { data: ref(deck), error: ref(error) }
}

function makeSearch({ is_active = false } = {}) {
  return {
    is_searching: ref(false),
    query: ref(''),
    is_active: ref(is_active),
    is_loading: ref(false),
    displayed_cards: ref([]),
    no_results: ref(false),
    open: vi.fn(),
    close: vi.fn(),
    toggle: vi.fn()
  }
}

function mount({
  deck = { id: 1, name: 'Test' },
  mode = 'view',
  editorOpts = {},
  searchOpts = {},
  withHideActionsCheck = false,
  hasCards = false,
  attachTo
} = {}) {
  hasCardsRef.value = hasCards
  useDeckQueryMock.mockReturnValue(makeDeckQuery(deck))
  useDeckViewShellMock.mockReturnValue(makeShell(mode))
  useCardListControllerMock.mockReturnValue(makeEditor(editorOpts))
  useCardSortMock.mockReturnValue({
    is_active: ref(false),
    displayed_cards: ref([]),
    is_loading: ref(false)
  })
  useCardSearchMock.mockReturnValue(makeSearch(searchOpts))
  return shallowMount(DeckView, {
    props: { id: '1' },
    attachTo,
    global: {
      plugins: [createTestingPinia({ createSpy: vi.fn })],
      stubs: {
        DeckShell: DeckShellStub,
        DeckHero: withHideActionsCheck ? DeckHeroStubWithProps : DeckHeroStub,
        DeckSkeleton: DeckSkeletonStub,
        ModeToolbar: ModeToolbarStub,
        ModeToolbarSkeleton: ModeToolbarSkeletonStub,
        ModeStack: ModeStackStub,
        CardGridSkeleton: CardGridSkeletonStub,
        CardGridEmpty: CardGridEmptyStub
      }
    }
  })
}

const HEADER_HEIGHT = 80
const HEADER_GAP = 24

let attached_host

function attachedHost() {
  attached_host = document.createElement('div')
  attached_host.dataset.layoutMode = 'desktop'
  attached_host.style.setProperty('--header-height', `${HEADER_HEIGHT}px`)
  document.body.appendChild(attached_host)

  return attached_host
}

function mainHeight(wrapper) {
  return getComputedStyle(wrapper.find('[data-testid="deck-view__main"]').element).height
}

function viewportFillHeight() {
  return `${window.innerHeight - HEADER_HEIGHT - HEADER_GAP}px`
}

afterEach(() => {
  attached_host?.remove()
  attached_host = undefined
})

describe('DeckView (views/deck/deck-view.vue)', () => {
  beforeEach(() => {
    useDeckQueryMock.mockReset()
    useCardListControllerMock.mockReset()
    useDeckViewShellMock.mockReset()
    useCardSortMock.mockReset()
    useCardSearchMock.mockReset()
    hasCardsRef.value = false
    mockUseDockDeclaration.mockClear()
    mockOpenDockPopover.mockClear()
    layoutModeRef.value = 'side-dock'
  })

  test('renders the deck-hero when the deck query has data', () => {
    const wrapper = mount({ deck: { id: 1, name: 'Test' } })
    expect(wrapper.find('[data-testid="deck-hero-stub"]').exists()).toBe(true)
  })

  test('omits the deck-hero when the deck query has no data yet', () => {
    const wrapper = mount({ deck: null })
    expect(wrapper.find('[data-testid="deck-hero-stub"]').exists()).toBe(false)
  })

  test('declares an empty bottom dock while the deck query has no data', () => {
    mount({ deck: null })

    expect(mockUseDockDeclaration.mock.calls.at(-1)[0]().bottom_dock).toEqual([])
  })

  test('declares a bottom dock once the deck has loaded', () => {
    mount({ deck: { id: 1, name: 'Test', card_count: 3 } })

    const more = slotOfKind(mockUseDockDeclaration.mock.calls.at(-1)[0]().bottom_dock, 'more')

    expect(more.items[0].disabled).toBe(false)
  })

  test('disables the Select item when the deck has no cards', () => {
    mount({ deck: { id: 1, name: 'Test', card_count: 0 } })

    const more = slotOfKind(mockUseDockDeclaration.mock.calls.at(-1)[0]().bottom_dock, 'more')

    expect(more.items[0].disabled).toBe(true)
  })

  // ── DeckSkeleton (top-level v-if) ─────────────────────────────────────────

  test('renders DeckSkeleton when deck query data is null (initial loading)', () => {
    const wrapper = mount({ deck: null })
    expect(wrapper.find('[data-testid="deck-skeleton-stub"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="deck-view"]').exists()).toBe(false)
  })

  test('renders real layout (not DeckSkeleton) when deck data is present', () => {
    const wrapper = mount({ deck: { id: 1, name: 'Test' } })
    expect(wrapper.find('[data-testid="deck-skeleton-stub"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="deck-view"]').exists()).toBe(true)
  })

  test('renders the empty placeholder when not loading and no cards', () => {
    const wrapper = mount({ editorOpts: { cards: [], isLoading: false } })
    expect(wrapper.find('[data-testid="deck-view__empty"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="mode-stack-stub"]').exists()).toBe(false)
  })

  test('shows card-grid-skeleton when loading with no cards yet', () => {
    const wrapper = mount({ editorOpts: { cards: [], isLoading: true } })
    expect(wrapper.find('[data-testid="deck-view__empty"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="card-grid-skeleton-stub"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="mode-stack-stub"]').exists()).toBe(false)
  })

  test('hides card-grid-skeleton once cards arrive (loading still true)', () => {
    const wrapper = mount({ editorOpts: { cards: [{ id: 1 }], isLoading: true } })
    expect(wrapper.find('[data-testid="card-grid-skeleton-stub"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="mode-stack-stub"]').exists()).toBe(true)
  })

  test('hides card-grid-skeleton when loading is false even with no cards', () => {
    const wrapper = mount({ editorOpts: { cards: [], isLoading: false } })
    expect(wrapper.find('[data-testid="card-grid-skeleton-stub"]').exists()).toBe(false)
  })

  test('renders the mode-stack when cards are loaded', () => {
    const wrapper = mount({ editorOpts: { cards: [{ id: 1 }] } })
    expect(wrapper.find('[data-testid="mode-stack-stub"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="deck-view__empty"]').exists()).toBe(false)
  })

  test('reflects shell.mode in data-mode on the main grid', () => {
    const view = mount({ mode: 'view' })
    expect(view.find('[data-testid="deck-view__main"]').attributes('data-mode')).toBe('view')

    const edit = mount({ mode: 'edit' })
    expect(edit.find('[data-testid="deck-view__main"]').attributes('data-mode')).toBe('edit')

    const importMode = mount({ mode: 'import' })
    expect(importMode.find('[data-testid="deck-view__main"]').attributes('data-mode')).toBe(
      'import'
    )
  })

  test('passes the parsed numeric deck id to useDeckQuery', () => {
    mount()
    const idArg = useDeckQueryMock.mock.calls[0][0]
    expect(idArg.value).toBe(1)
  })

  test('passes the parsed numeric deck id and shell to useCardListController', () => {
    mount()
    expect(useCardListControllerMock).toHaveBeenCalledWith(expect.objectContaining({ deck_id: 1 }))
  })

  test('hands the one dock-mode instance to both the shell and the list controller', () => {
    mount()
    const shell_modes = useDeckViewShellMock.mock.calls[0][0]
    const controller_modes = useCardListControllerMock.mock.calls[0][0].modes

    expect(controller_modes).toBe(shell_modes)
    expect(shell_modes.mode.value).toBeUndefined()
  })

  test('entering import mode on desktop does not open the import-sources popover', () => {
    layoutModeRef.value = 'desktop'
    mount()

    useCardListControllerMock.mock.calls[0][0].modes.enter('import')

    expect(mockOpenDockPopover).not.toHaveBeenCalled()
  })

  test('entering import mode below desktop opens the import-sources popover', () => {
    layoutModeRef.value = 'side-dock'
    mount()

    useCardListControllerMock.mock.calls[0][0].modes.enter('import')

    expect(mockOpenDockPopover).toHaveBeenCalledExactlyOnceWith('import-sources', null)
  })

  test('keeps the main layout stable across modes (no mode-dependent classes)', () => {
    const view = mount({ mode: 'view' })
    const edit = mount({ mode: 'edit' })
    const viewClasses = view.find('[data-testid="deck-view__main"]').classes()
    const editClasses = edit.find('[data-testid="deck-view__main"]').classes()
    expect(viewClasses).toEqual(editClasses)
  })

  test('pins the toolbar below the nav via a sticky wrapper', () => {
    const wrapper = mount()
    const toolbar = wrapper.find('[data-testid="deck-view__toolbar"]')
    expect(toolbar.exists()).toBe(true)
    expect(toolbar.classes()).toContain('sticky')
  })

  test('backs the sticky toolbar with a filler that covers the gap up to the nav', () => {
    const wrapper = mount()
    const backing = wrapper.find('[data-testid="deck-view__toolbar-backing"]')
    expect(backing.exists()).toBe(true)
    expect(backing.attributes('aria-hidden')).toBe('true')
  })

  // ── import mode: sticky toolbar hidden, layout branches on has_cards ──

  test('hides the sticky toolbar entirely in import mode', () => {
    const wrapper = mount({ mode: 'import' })
    expect(wrapper.find('[data-testid="deck-view__toolbar"]').exists()).toBe(false)
  })

  test('the toolbar renders again outside import mode', () => {
    const wrapper = mount({ mode: 'view' })
    expect(wrapper.find('[data-testid="deck-view__toolbar"]').exists()).toBe(true)
  })

  test('import mode with no cards fills the viewport, no bottom padding', async () => {
    await page.viewport(1400, 900)
    const wrapper = mount({ mode: 'import', hasCards: false, attachTo: attachedHost() })
    const main = wrapper.find('[data-testid="deck-view__main"]')
    expect(mainHeight(wrapper)).toBe(viewportFillHeight())
    expect(main.classes().some((c) => c.startsWith('pb-'))).toBe(false)
  })

  test('import mode with cards parsed switches to the padded scrolling branch', async () => {
    await page.viewport(1400, 900)
    const wrapper = mount({
      mode: 'import',
      hasCards: true,
      editorOpts: { cards: [{ id: 1 }] },
      attachTo: attachedHost()
    })
    const main = wrapper.find('[data-testid="deck-view__main"]')
    expect(main.classes().some((c) => c.startsWith('pb-'))).toBe(true)
    expect(mainHeight(wrapper)).not.toBe(viewportFillHeight())
  })

  // The dock clearance moved to the shared <main> in authenticated.vue — a
  // surviving dock term here would double the padding under the mobile dock.
  test('non-fills_viewport padding is a flat 1rem with no mobile-dock-height term', () => {
    const wrapper = mount({ mode: 'view', editorOpts: { cards: [{ id: 1 }] } })
    const main = wrapper.find('[data-testid="deck-view__main"]')
    expect(main.classes()).toContain('pb-[1rem]')
    expect(main.classes().some((c) => c.includes('mobile-dock-height'))).toBe(false)
  })

  // ── toolbar-skeleton swap ────────────────────────────────────

  test('shows mode-toolbar-skeleton when view_state is "empty"', () => {
    const wrapper = mount({ editorOpts: { cards: [], isLoading: false } })
    expect(wrapper.find('[data-testid="mode-toolbar-skeleton-stub"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="mode-toolbar-stub"]').exists()).toBe(false)
  })

  test('shows mode-toolbar (not skeleton) when view_state is "loading"', () => {
    const wrapper = mount({ editorOpts: { cards: [], isLoading: true } })
    expect(wrapper.find('[data-testid="mode-toolbar-skeleton-stub"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="mode-toolbar-stub"]').exists()).toBe(true)
  })

  test('shows mode-toolbar (not skeleton) when view_state is "ready"', () => {
    const wrapper = mount({ editorOpts: { cards: [{ id: 1 }], isLoading: false } })
    expect(wrapper.find('[data-testid="mode-toolbar-skeleton-stub"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="mode-toolbar-stub"]').exists()).toBe(true)
  })

  // ── deck-hero hide-actions driven by view_state ──────────────

  test('passes hideActions=true to deck-hero when view_state is "empty"', () => {
    const wrapper = mount({
      editorOpts: { cards: [], isLoading: false },
      withHideActionsCheck: true
    })
    const hero = wrapper.find('[data-testid="deck-hero-stub"]')
    expect(hero.attributes('data-hide-actions')).toBe('true')
  })

  test('passes hideActions=false to deck-hero when view_state is "ready"', () => {
    const wrapper = mount({
      editorOpts: { cards: [{ id: 1 }], isLoading: false },
      withHideActionsCheck: true
    })
    const hero = wrapper.find('[data-testid="deck-hero-stub"]')
    expect(hero.attributes('data-hide-actions')).toBe('false')
  })

  test('passes hideActions=false to deck-hero when view_state is "loading"', () => {
    const wrapper = mount({
      editorOpts: { cards: [], isLoading: true },
      withHideActionsCheck: true
    })
    const hero = wrapper.find('[data-testid="deck-hero-stub"]')
    expect(hero.attributes('data-hide-actions')).toBe('false')
  })

  // ── card-grid-empty renders when view_state is "empty" ─────────
  // The source adds data-testid="deck-view__empty" directly on the <card-grid-empty>
  // element; shallowMount passes it through as an attribute on the auto-stub.

  test('renders deck-view__empty (card-grid-empty) when view_state is "empty"', () => {
    const wrapper = mount({ editorOpts: { cards: [], isLoading: false } })
    expect(wrapper.find('[data-testid="deck-view__empty"]').exists()).toBe(true)
  })

  test('omits deck-view__empty when view_state is not "empty"', () => {
    const ready = mount({ editorOpts: { cards: [{ id: 1 }] } })
    expect(ready.find('[data-testid="deck-view__empty"]').exists()).toBe(false)

    const loading = mount({ editorOpts: { cards: [], isLoading: true } })
    expect(loading.find('[data-testid="deck-view__empty"]').exists()).toBe(false)
  })

  // ── view_state stays "ready" for a zero-result search ────────
  // Regression: a zero-result search used to fall back to the full empty-deck
  // layout (hiding the hero, reflowing the page) instead of letting the grid
  // show its own inline no-results message.

  test('view_state stays "ready" when search.is_active is true even with zero cards', () => {
    const wrapper = mount({
      editorOpts: { cards: [], isLoading: false },
      searchOpts: { is_active: true }
    })
    expect(wrapper.find('[data-testid="deck-view__empty"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="mode-toolbar-skeleton-stub"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="mode-toolbar-stub"]').exists()).toBe(true)
  })

  test('an active zero-result search does not hide deck-hero actions', () => {
    const wrapper = mount({
      editorOpts: { cards: [], isLoading: false },
      searchOpts: { is_active: true },
      withHideActionsCheck: true
    })
    const hero = wrapper.find('[data-testid="deck-hero-stub"]')
    expect(hero.attributes('data-hide-actions')).toBe('false')
  })

  // ── view_state stays "ready" for import mode on a zero-card deck ──
  // Regression: import mode used to fall through to the empty-deck's own
  // "Make the first one!" branch instead of mounting the import pane, since
  // both share the "no cards yet" precondition.

  test('view_state is "ready" (not "empty") when shell.mode is import on a zero-card deck', () => {
    const wrapper = mount({
      mode: 'import',
      editorOpts: { cards: [], isLoading: false }
    })
    expect(wrapper.find('[data-testid="mode-stack-stub"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="deck-view__empty"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="card-grid-skeleton-stub"]').exists()).toBe(false)
  })

  test('the toolbar-skeleton branch does not render in import mode on a zero-card deck', () => {
    const wrapper = mount({
      mode: 'import',
      editorOpts: { cards: [], isLoading: false }
    })
    expect(wrapper.find('[data-testid="mode-toolbar-skeleton-stub"]').exists()).toBe(false)
    // The sticky toolbar wrapper itself is hidden for the whole of import
    // mode, independent of view_state — see "hides the sticky toolbar
    // entirely in import mode" above.
    expect(wrapper.find('[data-testid="deck-view__toolbar"]').exists()).toBe(false)
  })

  test('deck-hero keeps its actions visible in import mode on a zero-card deck', () => {
    const wrapper = mount({
      mode: 'import',
      editorOpts: { cards: [], isLoading: false },
      withHideActionsCheck: true
    })
    const hero = wrapper.find('[data-testid="deck-hero-stub"]')
    expect(hero.attributes('data-hide-actions')).toBe('false')
  })

  test('a plain (non-import) empty deck still fills the viewport', async () => {
    await page.viewport(1400, 900)
    const wrapper = mount({
      mode: 'view',
      editorOpts: { cards: [], isLoading: false },
      attachTo: attachedHost()
    })
    expect(mainHeight(wrapper)).toBe(viewportFillHeight())
  })

  // ── useCardSearch wiring ─────────────────────────────────────
  // The search composable receives a shared query ref, the editor's all_cards,
  // and the editor's isLoading — no deck_id (filtering is now server-side).

  test('calls useCardSearch with a ref, all_cards, and isLoading', () => {
    mount()
    const [query_ref, all_cards, is_querying] = useCardSearchMock.mock.calls[0]
    expect(isRef(query_ref)).toBe(true)
    expect(isRef(all_cards)).toBe(true)
    expect(isRef(is_querying)).toBe(true)
  })

  // ── deck_query.error watcher ─────────────────────────────────

  function mountWithDeckQuery(deck_query) {
    useDeckQueryMock.mockReturnValue(deck_query)
    useDeckViewShellMock.mockReturnValue(makeShell('view'))
    useCardListControllerMock.mockReturnValue(makeEditor())
    useCardSortMock.mockReturnValue({
      is_active: ref(false),
      displayed_cards: ref([]),
      is_loading: ref(false)
    })
    useCardSearchMock.mockReturnValue(makeSearch())

    return shallowMount(DeckView, {
      props: { id: '1' },
      global: {
        stubs: {
          DeckShell: DeckShellStub,
          DeckHero: DeckHeroStub,
          DeckSkeleton: DeckSkeletonStub,
          ModeToolbar: ModeToolbarStub,
          ModeToolbarSkeleton: ModeToolbarSkeletonStub,
          ModeStack: ModeStackStub,
          CardGridSkeleton: CardGridSkeletonStub,
          CardGridEmpty: CardGridEmptyStub
        }
      }
    })
  }

  describe.each(['edit', 'reorder'])('entering %s mode', (target) => {
    test('resets a non-default sort back to default', () => {
      mount()
      const shell = useDeckViewShellMock.mock.results[0].value
      const modes = useDeckViewShellMock.mock.calls[0][0]
      shell.setSortBy('difficulty')

      modes.enter(target)

      expect(shell.sort_by.value).toBe('default')
    })
  })

  describe('deck_query.error watcher', () => {
    test('does not fire on mount when there is no error', () => {
      mockNotice.error.mockClear()
      const deck_query = makeDeckQuery({ id: 1, name: 'Test' })
      mountWithDeckQuery(deck_query)

      expect(mockNotice.error).not.toHaveBeenCalled()
    })

    test('fires an error notice once when the query error transitions from falsy to truthy', async () => {
      mockNotice.error.mockClear()
      const deck_query = makeDeckQuery({ id: 1, name: 'Test' })
      const wrapper = mountWithDeckQuery(deck_query)

      deck_query.error.value = new Error('load failed')
      await wrapper.vm.$nextTick()

      expect(mockNotice.error).toHaveBeenCalledTimes(1)
      expect(mockNotice.error).toHaveBeenCalledWith("Couldn't load this deck. Please try again.")
    })

    test('does not fire again on an unrelated re-render once already truthy', async () => {
      mockNotice.error.mockClear()
      const deck_query = makeDeckQuery({ id: 1, name: 'Test' })
      const wrapper = mountWithDeckQuery(deck_query)

      deck_query.error.value = new Error('load failed')
      await wrapper.vm.$nextTick()
      expect(mockNotice.error).toHaveBeenCalledTimes(1)

      // An unrelated prop/data change triggers a re-render without touching error.
      deck_query.data.value = { id: 1, name: 'Renamed' }
      await wrapper.vm.$nextTick()

      expect(mockNotice.error).toHaveBeenCalledTimes(1)
    })
  })
})
