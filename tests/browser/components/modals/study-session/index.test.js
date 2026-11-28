import '@/styles/main.css'

import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { mount } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import { defineComponent, h, nextTick, ref } from 'vue'
import StudySession from '@/views/study-session/index.vue'
import { LAYER_CONTEXT_KEY as OVERLAY_CONTEXT_KEY } from '@/overlay/context'
import { motionStoreStub } from '@tests/fixtures/motion'
import { nextFrames } from '@tests/helpers/settle'
import { mountOverlayLayers, removeOverlayLayers } from '@tests/helpers/overlay-layers'
import { slotStub } from '@tests/helpers/slot-stub'

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motionStoreStub() }))
// DialogCard claims the status bar text; stubbed so it doesn't need the theme store.
vi.mock('@/composables/ui/theme-status-bar-text', () => ({ useThemeStatusBarText: vi.fn() }))

// ── Hoisted mocks ──────────────────────────────────────────────────────────────

const { mockEmitSfx, mockEmitStudySfx } = vi.hoisted(() => ({
  mockEmitSfx: vi.fn(),
  mockEmitStudySfx: vi.fn()
}))

vi.mock('@/sfx/bus', () => ({
  emitSfx: mockEmitSfx,
  emitStudySfx: mockEmitStudySfx,
  emitHoverSfx: vi.fn()
}))

const { mockClearPersistedSession } = vi.hoisted(() => ({
  mockClearPersistedSession: vi.fn()
}))

vi.mock('@/composables/study-session/session-persistence', async (importOriginal) => {
  const actual = await importOriginal()
  return {
    ...actual,
    clearPersistedSession: mockClearPersistedSession
  }
})

// Deterministic replacement for the real GSAP-driven pane transition — the
// real one delays `onStart` (and the jingle it triggers) by 150ms, which
// `nextFrame`'s 2x rAF never reaches. Mirrors dialog-card-pager.test.js.
const { mockSessionPaneEnter, mockSessionPaneLeave } = vi.hoisted(() => ({
  mockSessionPaneEnter: vi.fn((options) => () => {
    options?.onStart?.()
    return { done: Promise.resolve() }
  }),
  mockSessionPaneLeave: vi.fn(() => ({ done: Promise.resolve() }))
}))

vi.mock('@/utils/animations/session-pane', () => ({
  sessionPaneEnter: mockSessionPaneEnter,
  sessionPaneLeave: mockSessionPaneLeave
}))

// Mock the session controller entirely — index.vue's own responsibility is the
// shell (header slots + phase/page switch), not the FSRS session itself. The
// controller's own orchestration is unit-tested directly elsewhere.
const {
  state_ref,
  results_ref,
  is_cover_ref,
  can_edit_ref,
  active_page_ref,
  summary_stage_ref,
  summary_category_ref,
  summary_editing_card_ref,
  is_selecting_ref,
  selected_count_ref,
  session_decks_ref,
  editing_ref,
  saving_ref,
  current_index_ref,
  cards_ref,
  prefs_are_default_ref,
  session_earnings_ref,
  mockShowSummaryStage,
  mockRequestClose,
  mockStartSession,
  mockStartEdit,
  mockFlipCurrentCard,
  mockStopEdit,
  mockOnMove,
  mockOnDelete,
  mockOpenSettings,
  mockCloseSettings,
  mockResetToDefaults,
  mockOpenSummaryCategory,
  mockCloseSummaryCategory,
  mockStopSummaryEdit,
  mockEnterSelection,
  mockExitSelection,
  mockSelectAllSummaryCards,
  mockOnDeleteSummarySelected,
  mockOnMoveSummarySelected,
  mockFlipSummaryEditingCard,
  controllerMock,
  capturedControllerOptions
} = await vi.hoisted(async () => {
  const { ref } = await import('vue')

  const state_ref = ref('studying')
  const results_ref = ref([])
  const is_cover_ref = ref(false)
  const can_edit_ref = ref(true)
  const active_page_ref = ref(null)
  const summary_stage_ref = ref('payout')
  const summary_category_ref = ref(null)
  const summary_editing_card_ref = ref(undefined)
  const is_selecting_ref = ref(false)
  const selected_count_ref = ref(0)
  const session_decks_ref = ref([{ id: 1, title: 'My Deck' }])
  const editing_ref = ref(false)
  const saving_ref = ref(false)
  const current_index_ref = ref(0)
  const cards_ref = ref([])
  const prefs_are_default_ref = ref(true)
  const session_earnings_ref = ref(null)
  const mockShowSummaryStage = vi.fn((stage) => {
    summary_stage_ref.value = stage
  })
  const mockRequestClose = vi.fn()
  const mockStartSession = vi.fn()
  const mockStartEdit = vi.fn()
  const mockFlipCurrentCard = vi.fn()
  const mockStopEdit = vi.fn()
  const mockOnMove = vi.fn()
  const mockOnDelete = vi.fn()
  const mockOpenSettings = vi.fn()
  const mockCloseSettings = vi.fn()
  const mockResetToDefaults = vi.fn()
  const mockOpenSummaryCategory = vi.fn()
  const mockCloseSummaryCategory = vi.fn()
  const mockStopSummaryEdit = vi.fn()
  const mockEnterSelection = vi.fn()
  const mockExitSelection = vi.fn()
  const mockSelectAllSummaryCards = vi.fn()
  const mockOnDeleteSummarySelected = vi.fn()
  const mockOnMoveSummarySelected = vi.fn()
  const mockFlipSummaryEditingCard = vi.fn()

  const controllerMock = {
    state: state_ref,
    results: results_ref,
    is_cover: is_cover_ref,
    can_edit: can_edit_ref,
    sessionDecks: session_decks_ref,
    editing: editing_ref,
    saving: saving_ref,
    current_index: current_index_ref,
    cards: cards_ref,
    session_earnings: session_earnings_ref,
    active_page: active_page_ref,
    summary_stage: summary_stage_ref,
    summary_category: summary_category_ref,
    summary_editing_card: summary_editing_card_ref,
    summary_selection: {
      is_selecting: is_selecting_ref,
      selected_count: selected_count_ref,
      all_cards_selected: ref(false),
      enterSelection: mockEnterSelection,
      exitSelection: mockExitSelection,
      clearSelectedCards: vi.fn()
    },
    prefs_are_default: prefs_are_default_ref,
    requestClose: mockRequestClose,
    startSession: mockStartSession,
    startEdit: mockStartEdit,
    flipCurrentCard: mockFlipCurrentCard,
    stopEdit: mockStopEdit,
    onMove: mockOnMove,
    onDelete: mockOnDelete,
    openSettings: mockOpenSettings,
    closeSettings: mockCloseSettings,
    resetToDefaults: mockResetToDefaults,
    showSummaryStage: mockShowSummaryStage,
    openSummaryCategory: mockOpenSummaryCategory,
    closeSummaryCategory: mockCloseSummaryCategory,
    stopSummaryEdit: mockStopSummaryEdit,
    selectAllSummaryCards: mockSelectAllSummaryCards,
    onDeleteSummarySelected: mockOnDeleteSummarySelected,
    onMoveSummarySelected: mockOnMoveSummarySelected,
    flipSummaryEditingCard: mockFlipSummaryEditingCard
  }

  return {
    state_ref,
    results_ref,
    is_cover_ref,
    can_edit_ref,
    active_page_ref,
    summary_stage_ref,
    summary_category_ref,
    summary_editing_card_ref,
    is_selecting_ref,
    selected_count_ref,
    session_decks_ref,
    editing_ref,
    saving_ref,
    current_index_ref,
    cards_ref,
    prefs_are_default_ref,
    session_earnings_ref,
    mockShowSummaryStage,
    mockRequestClose,
    mockStartSession,
    mockStartEdit,
    mockFlipCurrentCard,
    mockStopEdit,
    mockOnMove,
    mockOnDelete,
    mockOpenSettings,
    mockCloseSettings,
    mockResetToDefaults,
    mockOpenSummaryCategory,
    mockCloseSummaryCategory,
    mockStopSummaryEdit,
    mockEnterSelection,
    mockExitSelection,
    mockSelectAllSummaryCards,
    mockOnDeleteSummarySelected,
    mockOnMoveSummarySelected,
    mockFlipSummaryEditingCard,
    controllerMock,
    capturedControllerOptions: { current: null }
  }
})

vi.mock('@/views/study-session/composables/session-controller', () => ({
  provideStudySessionController: (options) => {
    capturedControllerOptions.current = options
    return controllerMock
  },
  useInjectedStudySessionController: () => controllerMock
}))

// ── Stubs ─────────────────────────────────────────────────────────────────────

const SessionStudyingStub = defineComponent({
  name: 'SessionStudying',
  setup: () => slotStub('session-studying-stub')
})

const SessionSummaryStub = defineComponent({
  name: 'SessionSummary',
  props: ['results'],
  emits: ['open-category'],
  setup(_props, { emit }) {
    return () =>
      h(
        'div',
        {
          'data-testid': 'session-summary-stub'
        },
        [
          h('button', {
            'data-testid': 'summary-open-category-btn',
            onClick: () => emit('open-category', 'stuck')
          })
        ]
      )
  }
})

const SessionPayoutStub = defineComponent({
  name: 'SessionPayout',
  props: ['results', 'earnings'],
  emits: ['open-stats', 'close'],
  setup(props, { emit }) {
    return () =>
      h(
        'div',
        {
          'data-testid': 'session-payout-stub',
          'data-earnings': JSON.stringify(props.earnings)
        },
        [
          h('button', {
            'data-testid': 'session-payout__stats-button',
            onClick: () => emit('open-stats')
          }),
          h('button', { 'data-testid': 'payout-close-btn', onClick: () => emit('close') })
        ]
      )
  }
})

const SessionSummaryCategoryStub = defineComponent({
  name: 'SessionSummaryCategory',
  props: ['results', 'category'],
  setup: () => slotStub('session-summary-category-stub')
})

const SessionSettingsStub = defineComponent({
  name: 'SessionSettings',
  setup: () => slotStub('session-settings-stub')
})

// Rating buttons and the progress bar reach several session-controller fields
// this file's controllerMock doesn't hydrate (rating times, preview flags,
// current card index) — each has its own dedicated test file, so it's
// stubbed here rather than fully hydrated.
const RatingButtonsStub = defineComponent({
  name: 'RatingButtons',
  emits: ['started'],
  setup: () => slotStub('rating-buttons-stub')
})

const SessionProgressStub = defineComponent({
  name: 'SessionProgress',
  setup: () => slotStub('session-progress-stub')
})

// ── Helpers ───────────────────────────────────────────────────────────────────

let captured_veto

function requestVetoClose() {
  return captured_veto?.()
}

function makeWrapper({ close = vi.fn(), deck_ids = [1], real_transition = false } = {}) {
  captured_veto = undefined

  return {
    close,
    deck_ids,
    requestVetoClose: () => captured_veto?.(),
    wrapper: mount(StudySession, {
      props: { deck_ids },
      global: {
        stubs: {
          SessionStudying: SessionStudyingStub,
          SessionPayout: SessionPayoutStub,
          SessionSummary: SessionSummaryStub,
          SessionSummaryCategory: SessionSummaryCategoryStub,
          SessionSettings: SessionSettingsStub,
          RatingButtons: RatingButtonsStub,
          SessionProgress: SessionProgressStub,
          ...(real_transition ? { transition: false } : {})
        },
        provide: {
          [OVERLAY_CONTEXT_KEY]: {
            placement: ref('center'),
            close,
            dismiss: vi.fn(),
            onCloseRequest: (fn) => {
              captured_veto = fn
            },
            entered: Promise.resolve()
          }
        }
      },
      attachTo: document.body
    })
  }
}

/** Simulates the engine reaching "summary" — the shell's own transition into the summary phase. */
async function finishSession(results = []) {
  results_ref.value = results
  state_ref.value = 'summary'
  await nextTick()
  await nextFrames()
}

async function openStatsPage(wrapper) {
  await wrapper.find('[data-testid="session-payout__stats-button"]').trigger('click')
  await nextTick()
  await nextFrames()
}

/** Simulates the controller opening the settings page. */
async function openSettingsPage() {
  active_page_ref.value = 'settings'
  await nextTick()
  await nextFrames()
}

/** Simulates the controller opening a summary category page. */
async function openCategoryPage(category = 'stuck') {
  summary_stage_ref.value = 'stats'
  summary_category_ref.value = category
  await nextTick()
  await nextFrames()
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('StudySession (index.vue)', () => {
  afterEach(() => {
    removeOverlayLayers()
  })

  beforeEach(() => {
    mountOverlayLayers()
    setActivePinia(createPinia())
    mockEmitSfx.mockReset()
    mockEmitStudySfx.mockClear()
    mockClearPersistedSession.mockClear()
    mockRequestClose.mockClear()
    mockStartSession.mockClear()
    mockStartEdit.mockClear()
    mockFlipCurrentCard.mockClear()
    mockStopEdit.mockClear()
    mockOnMove.mockClear()
    mockOnDelete.mockClear()
    mockOpenSettings.mockClear()
    mockCloseSettings.mockClear()
    mockResetToDefaults.mockClear()
    mockOpenSummaryCategory.mockClear()
    mockCloseSummaryCategory.mockClear()
    mockStopSummaryEdit.mockClear()
    mockEnterSelection.mockClear()
    mockExitSelection.mockClear()
    mockSelectAllSummaryCards.mockClear()
    mockOnDeleteSummarySelected.mockClear()
    mockOnMoveSummarySelected.mockClear()
    mockFlipSummaryEditingCard.mockClear()
    state_ref.value = 'studying'
    results_ref.value = []
    is_cover_ref.value = false
    can_edit_ref.value = true
    active_page_ref.value = null
    summary_stage_ref.value = 'payout'
    mockShowSummaryStage.mockClear()
    summary_category_ref.value = null
    summary_editing_card_ref.value = undefined
    is_selecting_ref.value = false
    selected_count_ref.value = 0
    session_decks_ref.value = [{ id: 1, title: 'My Deck' }]
    editing_ref.value = false
    saving_ref.value = false
    current_index_ref.value = 0
    cards_ref.value = []
    prefs_are_default_ref.value = true
    session_earnings_ref.value = null
    capturedControllerOptions.current = null
    captured_veto = undefined
  })

  // ── Initial phase: studying ────────────────────────────────────────────────

  test('renders session-studying in studying phase', () => {
    const { wrapper } = makeWrapper()
    expect(wrapper.find('[data-testid="session-studying-stub"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="session-summary-stub"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="session-payout-stub"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="session-settings-stub"]').exists()).toBe(false)
  })

  // ── deck_ids wiring ────────────────────────────────────────────

  test('passes the deck_ids prop straight through to provideStudySessionController', () => {
    makeWrapper({ deck_ids: [4, 5] })
    expect(capturedControllerOptions.current.deck_ids).toEqual([4, 5])
  })

  // ── nav_mode: close vs stop vs back ───────────────────────────

  describe('header-start nav_mode', () => {
    test('renders "close" when is_cover is true (studying phase)', () => {
      is_cover_ref.value = true
      const { wrapper } = makeWrapper()
      expect(wrapper.find('[data-testid="session-header__close"]').exists()).toBe(true)
    })

    test('renders "stop" when not is_cover during studying', () => {
      is_cover_ref.value = false
      const { wrapper } = makeWrapper()
      expect(wrapper.find('[data-testid="session-header__stop"]').exists()).toBe(true)
    })

    test('renders "back" on the stats page, regardless of is_cover', async () => {
      is_cover_ref.value = false
      const { wrapper } = makeWrapper()

      await finishSession([])
      await openStatsPage(wrapper)

      expect(wrapper.find('[data-testid="session-header__back"]').exists()).toBe(true)
    })

    test('keeps the pre-payout "stop" nav while the payout hides the header', async () => {
      const { wrapper } = makeWrapper()

      await finishSession([])

      expect(wrapper.find('[data-testid="session-header__stop"]').exists()).toBe(true)
      expect(wrapper.find('[data-testid="session-header__close"]').exists()).toBe(false)
    })

    test('renders "back" while the settings page is active, even mid-cover', async () => {
      is_cover_ref.value = true
      const { wrapper } = makeWrapper()

      await openSettingsPage()

      expect(wrapper.find('[data-testid="session-header__back"]').exists()).toBe(true)
      expect(wrapper.find('[data-testid="session-header__close"]').exists()).toBe(false)
    })

    test('renders "back" while a summary category page is open', async () => {
      const { wrapper } = makeWrapper()
      await finishSession([])
      await openCategoryPage()

      expect(wrapper.find('[data-testid="session-header__back"]').exists()).toBe(true)
      expect(wrapper.find('[data-testid="session-header__close"]').exists()).toBe(false)
    })
  })

  // ── header-end menu: only during studying, never on settings ──

  test('header-end (menu) renders during the studying phase', () => {
    const { wrapper } = makeWrapper()
    expect(wrapper.find('[data-testid="session-header__menu"]').exists()).toBe(true)
  })

  test('header-end (menu) is absent on the stats page', async () => {
    const { wrapper } = makeWrapper()
    await finishSession([])
    await openStatsPage(wrapper)
    expect(wrapper.find('[data-testid="session-header__menu"]').exists()).toBe(false)
  })

  test('header-end (menu) is absent while the settings page is active', async () => {
    const { wrapper } = makeWrapper()
    await openSettingsPage()
    expect(wrapper.find('[data-testid="session-header__menu"]').exists()).toBe(false)
  })

  // ── header-end menu delegates to the controller ────────────────────────────

  test('menu edit/move/delete/settings delegate to the controller', async () => {
    const { wrapper } = makeWrapper()

    const menu = wrapper.findComponent({ name: 'SessionHeaderMenu' })
    menu.vm.$emit('edit')
    menu.vm.$emit('move')
    menu.vm.$emit('delete')
    menu.vm.$emit('settings')

    expect(mockStartEdit).toHaveBeenCalledOnce()
    expect(mockOnMove).toHaveBeenCalledOnce()
    expect(mockOnDelete).toHaveBeenCalledOnce()
    expect(mockOpenSettings).toHaveBeenCalledOnce()
  })

  // ── header-end select button: category page only ─────────────

  describe('header-end select button', () => {
    test('is absent during studying and on the summary landing page', async () => {
      const { wrapper } = makeWrapper()
      expect(wrapper.find('[data-testid="session-summary__select-button"]').exists()).toBe(false)

      await finishSession([])
      expect(wrapper.find('[data-testid="session-summary__select-button"]').exists()).toBe(false)
    })

    test('renders on a summary category page', async () => {
      const { wrapper } = makeWrapper()
      await finishSession([])
      await openCategoryPage()

      expect(wrapper.find('[data-testid="session-summary__select-button"]').exists()).toBe(true)
    })

    test('is absent on a category page while its card editor is open', async () => {
      const { wrapper } = makeWrapper()
      await finishSession([])
      await openCategoryPage()
      summary_editing_card_ref.value = { id: 1, deck_id: 1 }
      await nextTick()

      expect(wrapper.find('[data-testid="session-summary__select-button"]').exists()).toBe(false)
    })

    test('pressing it calls enterSelection when not already selecting, and plays the ui.select sfx', async () => {
      const { wrapper } = makeWrapper()
      await finishSession([])
      await openCategoryPage()
      mockEmitSfx.mockClear()

      await wrapper.find('[data-testid="session-summary__select-button"]').trigger('click')

      expect(mockEnterSelection).toHaveBeenCalledOnce()
      expect(mockExitSelection).not.toHaveBeenCalled()
      expect(mockEmitSfx).toHaveBeenCalledWith('ui.select')
    })

    test('pressing it calls exitSelection while already selecting, and plays ui.deselect', async () => {
      const { wrapper } = makeWrapper()
      await finishSession([])
      await openCategoryPage()
      is_selecting_ref.value = true
      await nextTick()
      mockEmitSfx.mockClear()

      await wrapper.find('[data-testid="session-summary__select-button"]').trigger('click')

      expect(mockExitSelection).toHaveBeenCalledOnce()
      expect(mockEnterSelection).not.toHaveBeenCalled()
      expect(mockEmitSfx).toHaveBeenCalledWith('ui.deselect')
    })
  })

  // ── toolbar bulk-actions bar: category page while selecting ──

  describe('toolbar bulk-actions bar', () => {
    test('is absent on a category page while not selecting', async () => {
      const { wrapper } = makeWrapper()
      await finishSession([])
      await openCategoryPage()

      expect(wrapper.find('[data-testid="session-summary__bulk-actions"]').exists()).toBe(false)
    })

    test('renders on a category page while selecting', async () => {
      const { wrapper } = makeWrapper()
      await finishSession([])
      await openCategoryPage()
      is_selecting_ref.value = true
      await nextTick()

      expect(wrapper.find('[data-testid="session-summary__bulk-actions"]').exists()).toBe(true)
    })

    test('is absent on the summary stats page even while selecting', async () => {
      const { wrapper } = makeWrapper()
      await finishSession([])
      await openStatsPage(wrapper)
      is_selecting_ref.value = true
      await nextTick()

      expect(wrapper.find('[data-testid="session-summary__bulk-actions"]').exists()).toBe(false)
      expect(wrapper.find('[data-testid="session-summary__close"]').exists()).toBe(true)
    })
  })

  // ── toolbar_variant resolves per page/state ───────────────────

  describe('toolbar_variant', () => {
    test('studying + rating: shows rating-buttons, not the flip/done footer', () => {
      const { wrapper } = makeWrapper()

      expect(wrapper.find('[data-testid="rating-buttons-stub"]').exists()).toBe(true)
      expect(wrapper.find('[data-testid="study-flip-done-footer"]').exists()).toBe(false)
    })

    test('studying + editing: shows the flip/done footer, wired to flipCurrentCard/stopEdit', async () => {
      const { wrapper } = makeWrapper()
      editing_ref.value = true
      await nextTick()

      expect(wrapper.find('[data-testid="rating-buttons-stub"]').exists()).toBe(false)
      expect(wrapper.find('[data-testid="study-flip-done-footer"]').exists()).toBe(true)

      await wrapper.find('[data-testid="study-flip-done-footer__flip"]').trigger('click')
      expect(mockFlipCurrentCard).toHaveBeenCalledOnce()

      await wrapper.find('[data-testid="study-flip-done-footer__done"]').trigger('click')
      expect(mockStopEdit).toHaveBeenCalledOnce()
    })

    test('settings: shows the reset button, disabled per prefs_are_default, wired to resetToDefaults', async () => {
      const { wrapper } = makeWrapper()
      await openSettingsPage()
      prefs_are_default_ref.value = false
      await nextTick()

      const reset = wrapper.find('[data-testid="session-settings__reset"]')
      expect(reset.exists()).toBe(true)
      expect(reset.attributes('aria-disabled')).toBeUndefined()

      await reset.trigger('click')
      expect(mockResetToDefaults).toHaveBeenCalledOnce()
    })

    test('settings: the reset button is disabled when prefs_are_default is true', async () => {
      const { wrapper } = makeWrapper()
      await openSettingsPage()
      prefs_are_default_ref.value = true
      await nextTick()

      expect(
        wrapper.find('[data-testid="session-settings__reset"]').attributes('aria-disabled')
      ).toBe('true')
    })

    test('summary stats page: shows the summary close button', async () => {
      const { wrapper } = makeWrapper()
      await finishSession([])
      await openStatsPage(wrapper)

      expect(wrapper.find('[data-testid="session-summary__close"]').exists()).toBe(true)
      expect(wrapper.find('[data-testid="study-flip-done-footer"]').exists()).toBe(false)
    })

    test('category default (not selecting, not editing): shows the category close button, wired to onClosed', async () => {
      const { wrapper, close } = makeWrapper()
      await finishSession([])
      await openCategoryPage()

      const category_close = wrapper.find('[data-testid="session-summary-category__close"]')
      expect(category_close.exists()).toBe(true)

      await category_close.trigger('click')
      expect(mockClearPersistedSession).toHaveBeenCalledOnce()
      expect(close).toHaveBeenCalledOnce()
    })

    test('category editing: shows the flip/done footer, wired to flipSummaryEditingCard/stopSummaryEdit', async () => {
      const { wrapper } = makeWrapper()
      await finishSession([])
      await openCategoryPage()
      summary_editing_card_ref.value = { id: 1, deck_id: 1 }
      await nextTick()

      expect(wrapper.find('[data-testid="session-summary-category__close"]').exists()).toBe(false)
      expect(wrapper.find('[data-testid="study-flip-done-footer"]').exists()).toBe(true)

      await wrapper.find('[data-testid="study-flip-done-footer__flip"]').trigger('click')
      expect(mockFlipSummaryEditingCard).toHaveBeenCalledOnce()

      await wrapper.find('[data-testid="study-flip-done-footer__done"]').trigger('click')
      expect(mockStopSummaryEdit).toHaveBeenCalledOnce()
    })

    test('category selecting: shows the bulk-actions bar, not the category close button', async () => {
      const { wrapper } = makeWrapper()
      await finishSession([])
      await openCategoryPage()
      is_selecting_ref.value = true
      await nextTick()

      expect(wrapper.find('[data-testid="session-summary__bulk-actions"]').exists()).toBe(true)
      expect(wrapper.find('[data-testid="session-summary-category__close"]').exists()).toBe(false)
    })
  })

  // ── onHeaderStop is page/phase-aware ──────────────────────────

  describe('onHeaderStop: settings/category back vs phase-aware close/stop', () => {
    test('while on the settings page, the back button calls closeSettings — not requestClose/onClosed', async () => {
      const { wrapper, close } = makeWrapper()
      await openSettingsPage()

      await wrapper.find('[data-testid="session-header__back"]').trigger('click')

      expect(mockCloseSettings).toHaveBeenCalledOnce()
      expect(mockRequestClose).not.toHaveBeenCalled()
      expect(close).not.toHaveBeenCalled()
    })

    test('while a summary category page is open, the back button calls closeSummaryCategory', async () => {
      const { wrapper, close } = makeWrapper()
      await finishSession([])
      await openCategoryPage()

      await wrapper.find('[data-testid="session-header__back"]').trigger('click')

      expect(mockCloseSummaryCategory).toHaveBeenCalledOnce()
      expect(mockRequestClose).not.toHaveBeenCalled()
      expect(close).not.toHaveBeenCalled()
    })

    test('while a summary card editor is open, the back button calls stopSummaryEdit — not closeSummaryCategory', async () => {
      const { wrapper, close } = makeWrapper()
      await finishSession([])
      await openCategoryPage()
      summary_editing_card_ref.value = { id: 1, deck_id: 1 }
      await nextTick()

      await wrapper.find('[data-testid="session-header__back"]').trigger('click')

      expect(mockStopSummaryEdit).toHaveBeenCalledOnce()
      expect(mockCloseSummaryCategory).not.toHaveBeenCalled()
      expect(close).not.toHaveBeenCalled()
    })

    test('during studying, the stop button calls the controller requestClose(), not onClosed directly', async () => {
      const { wrapper, close } = makeWrapper()

      await wrapper.find('[data-testid="session-header__stop"]').trigger('click')

      expect(mockRequestClose).toHaveBeenCalledOnce()
      expect(mockClearPersistedSession).not.toHaveBeenCalled()
      expect(close).not.toHaveBeenCalled()
    })

    test('on the stats page, the back button returns to the payout — not onClosed', async () => {
      const { wrapper, close } = makeWrapper()
      await finishSession([])
      await openStatsPage(wrapper)

      expect(wrapper.find('[data-testid="session-header__back"]').exists()).toBe(true)
      await wrapper.find('[data-testid="session-header__back"]').trigger('click')

      expect(mockShowSummaryStage).toHaveBeenNthCalledWith(2, 'payout')
      expect(mockClearPersistedSession).not.toHaveBeenCalled()
      expect(close).not.toHaveBeenCalled()
    })

    test('during summary, the toolbar close button calls onClosed() directly — clear persisted session, close(), no sfx of its own', async () => {
      const { wrapper, close } = makeWrapper()
      await finishSession([])
      await openStatsPage(wrapper)

      await wrapper.find('[data-testid="session-summary__close"]').trigger('click')

      expect(mockRequestClose).not.toHaveBeenCalled()
      expect(mockEmitSfx).not.toHaveBeenCalledWith('dialog.close')
      expect(mockClearPersistedSession).toHaveBeenCalledOnce()
      expect(close).toHaveBeenCalledOnce()
    })
  })

  // ── useModalRequestClose (backdrop/esc) — settings/category-aware ─

  describe('useModalRequestClose (backdrop/esc)', () => {
    test('on the settings page while still on the cover, backdrop/esc dismisses the session (onClosed)', async () => {
      is_cover_ref.value = true
      const { close } = makeWrapper()
      await openSettingsPage()

      requestVetoClose()

      expect(mockEmitSfx).not.toHaveBeenCalledWith('dialog.close')
      expect(mockClearPersistedSession).toHaveBeenCalledOnce()
      expect(close).toHaveBeenCalledOnce()
      expect(mockCloseSettings).not.toHaveBeenCalled()
    })

    test('on the settings page mid-session (not cover), backdrop/esc returns to the session (closeSettings)', async () => {
      is_cover_ref.value = false
      const { close } = makeWrapper()
      await openSettingsPage()

      requestVetoClose()

      expect(mockCloseSettings).toHaveBeenCalledOnce()
      expect(close).not.toHaveBeenCalled()
    })

    test('with a summary category page open, backdrop/esc returns to the summary stats list (closeSummaryCategory)', async () => {
      const { close } = makeWrapper()
      await finishSession([])
      await openCategoryPage()

      requestVetoClose()

      expect(mockCloseSummaryCategory).toHaveBeenCalledOnce()
      expect(mockRequestClose).not.toHaveBeenCalled()
      expect(close).not.toHaveBeenCalled()
    })

    test('with a summary card editor open, backdrop/esc returns to the category page (stopSummaryEdit) — not closeSummaryCategory', async () => {
      const { close } = makeWrapper()
      await finishSession([])
      await openCategoryPage()
      summary_editing_card_ref.value = { id: 1, deck_id: 1 }
      await nextTick()

      requestVetoClose()

      expect(mockStopSummaryEdit).toHaveBeenCalledOnce()
      expect(mockCloseSummaryCategory).not.toHaveBeenCalled()
      expect(close).not.toHaveBeenCalled()
    })

    test('during studying (no settings page), esc/backdrop calls the controller requestClose()', () => {
      const { close } = makeWrapper()

      requestVetoClose()

      expect(mockRequestClose).toHaveBeenCalledOnce()
      expect(close).not.toHaveBeenCalled()
    })

    test('during summary, esc/backdrop calls onClosed() — clearPersistedSession + close(), no sfx of its own', async () => {
      const { close } = makeWrapper()
      await finishSession([])

      requestVetoClose()

      expect(mockRequestClose).not.toHaveBeenCalled()
      expect(mockEmitSfx).not.toHaveBeenCalledWith('dialog.close')
      expect(mockClearPersistedSession).toHaveBeenCalledOnce()
      expect(close).toHaveBeenCalledOnce()
    })
  })

  // ── current_page: settings/category takes precedence over phase ─

  test('current_page renders the settings pane when active_page is "settings", regardless of phase', async () => {
    const { wrapper } = makeWrapper()
    await openSettingsPage()

    expect(wrapper.find('[data-testid="session-settings-stub"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="session-studying-stub"]').exists()).toBe(false)
  })

  test('current_page renders the summary-category pane when summary_category is set', async () => {
    const { wrapper } = makeWrapper()
    await finishSession([])
    await openCategoryPage('new')

    expect(wrapper.find('[data-testid="session-summary-category-stub"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="session-summary-stub"]').exists()).toBe(false)
  })

  test('state === "summary" switches phase to the payout page first', async () => {
    const { wrapper } = makeWrapper()

    await finishSession([])

    expect(wrapper.find('[data-testid="session-payout-stub"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="session-summary-stub"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="session-studying-stub"]').exists()).toBe(false)
  })

  test('summary_stage "stats" renders the stats pane instead of the payout', async () => {
    const { wrapper } = makeWrapper()
    await finishSession([])
    await openStatsPage(wrapper)

    expect(wrapper.find('[data-testid="session-summary-stub"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="session-payout-stub"]').exists()).toBe(false)
  })

  test('the payout open-stats event calls showSummaryStage("stats") and shows the stats pane', async () => {
    const { wrapper } = makeWrapper()
    await finishSession([])

    await wrapper.find('[data-testid="session-payout__stats-button"]').trigger('click')
    await nextFrames()

    expect(mockShowSummaryStage).toHaveBeenCalledExactlyOnceWith('stats')
    expect(wrapper.find('[data-testid="session-summary-stub"]').exists()).toBe(true)
  })

  test('the payout close event calls onClosed (clear + close)', async () => {
    const { wrapper, close } = makeWrapper()
    await finishSession([])

    await wrapper.find('[data-testid="payout-close-btn"]').trigger('click')

    expect(mockClearPersistedSession).toHaveBeenCalledOnce()
    expect(close).toHaveBeenCalledOnce()
  })

  test('state === "loading" still renders the studying pane, not summary', async () => {
    state_ref.value = 'loading'
    const { wrapper } = makeWrapper()
    await nextTick()

    expect(wrapper.find('[data-testid="session-studying-stub"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="session-summary-stub"]').exists()).toBe(false)
  })

  test('state === "cover" still renders the studying pane, not summary', async () => {
    state_ref.value = 'cover'
    const { wrapper } = makeWrapper()
    await nextTick()

    expect(wrapper.find('[data-testid="session-studying-stub"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="session-summary-stub"]').exists()).toBe(false)
  })

  test('controller results are forwarded to session-payout and, on the stats page, session-summary', async () => {
    const { wrapper } = makeWrapper()
    const results = [{ card_id: 1, passed: true }]

    await finishSession(results)
    expect(wrapper.findComponent({ name: 'SessionPayout' }).props('results')).toEqual(results)

    await openStatsPage(wrapper)
    expect(wrapper.findComponent({ name: 'SessionSummary' }).props('results')).toEqual(results)
  })

  test('controller session_earnings is forwarded to session-payout as its earnings prop', async () => {
    const { wrapper } = makeWrapper()
    const earnings = { base: 2, bonus: 1, balance: 340 }
    session_earnings_ref.value = earnings

    await finishSession([])

    expect(wrapper.findComponent({ name: 'SessionPayout' }).props('earnings')).toEqual(earnings)
    expect(wrapper.find('[data-testid="session-payout-stub"]').attributes('data-earnings')).toBe(
      JSON.stringify(earnings)
    )
  })

  test('controller results and the opened category are forwarded to session-summary-category', async () => {
    const { wrapper } = makeWrapper()
    const results = [{ card_id: 1, passed: false }]

    await finishSession(results)
    await openCategoryPage('stuck')

    const category_page = wrapper.findComponent({ name: 'SessionSummaryCategory' })
    expect(category_page.props('results')).toEqual(results)
    expect(category_page.props('category')).toBe('stuck')
  })

  // ── summary open-category forwards to the controller ─────────

  test('summary open-category event calls the controller openSummaryCategory', async () => {
    const { wrapper } = makeWrapper()

    await finishSession([])
    await openStatsPage(wrapper)
    await wrapper.find('[data-testid="summary-open-category-btn"]').trigger('click')

    expect(mockOpenSummaryCategory).toHaveBeenCalledWith('stuck')
  })

  // ── Toolbar close button ──────────────────────────────────────
  // The close button lives in study-session/index.vue's #toolbar now — moved
  // out of session-summary/index.vue, which no longer emits close.

  test('renders a toolbar close button only on the summary stats page, not on a category page', async () => {
    const { wrapper } = makeWrapper()
    await finishSession([])
    await openStatsPage(wrapper)

    expect(wrapper.find('[data-testid="session-summary__close"]').exists()).toBe(true)

    await openCategoryPage()
    expect(wrapper.find('[data-testid="session-summary__close"]').exists()).toBe(false)
  })

  test('the toolbar close button calls onClosed (clear + close, no sfx of its own)', async () => {
    const { wrapper, close } = makeWrapper()

    await finishSession([])
    await openStatsPage(wrapper)
    await wrapper.find('[data-testid="session-summary__close"]').trigger('click')

    expect(mockEmitSfx).not.toHaveBeenCalledWith('dialog.close')
    expect(mockClearPersistedSession).toHaveBeenCalledOnce()
    expect(close).toHaveBeenCalledOnce()
  })

  // ── Title computation: settings vs category vs single-deck vs multi-deck ──

  test('title is the settings i18n key while the settings page is active', async () => {
    const { wrapper } = makeWrapper()
    await openSettingsPage()

    const title = wrapper.find('[data-testid="dialog-card-header__title"]').text()
    expect(title.length).toBeGreaterThan(0)
    expect(title).not.toBe('My Deck')
  })

  test('title is the category-specific i18n key while a summary category page is open', async () => {
    const { wrapper } = makeWrapper()
    await finishSession([])
    await openCategoryPage('stuck')

    const title = wrapper.find('[data-testid="dialog-card-header__title"]').text()
    expect(title.length).toBeGreaterThan(0)
    expect(title).not.toBe('My Deck')
  })

  test('title equals sessionDecks[0].title when exactly one session deck is resolved', () => {
    session_decks_ref.value = [{ id: 1, title: 'My Deck' }]
    const { wrapper } = makeWrapper()
    expect(wrapper.find('[data-testid="dialog-card-header__title"]').text()).toBe('My Deck')
  })

  test('title is the multiple-decks i18n key when more than one session deck is resolved', () => {
    session_decks_ref.value = [
      { id: 1, title: 'Deck One' },
      { id: 2, title: 'Deck Two' }
    ]
    const { wrapper } = makeWrapper({ deck_ids: [1, 2] })

    const title = wrapper.find('[data-testid="dialog-card-header__title"]').text()
    expect(title).not.toBe('Deck One')
    expect(title).not.toBe('Deck Two')
    expect(title.length).toBeGreaterThan(0)
  })

  test('falls back to the multiple-decks i18n key before any session deck has resolved', () => {
    session_decks_ref.value = []
    const { wrapper } = makeWrapper()
    expect(wrapper.find('[data-testid="dialog-card-header__title"]').text()).toBe('Multiple Decks')
  })

  // ── emitStudySfx fires in pane enter's onStart, not at phase-flip ─

  test('session.complete sfx is NOT emitted directly when state flips to summary', async () => {
    const { wrapper } = makeWrapper()

    await finishSession([])

    expect(wrapper.find('[data-testid="session-payout-stub"]').exists()).toBe(true)
    expect(mockEmitStudySfx).not.toHaveBeenCalledWith('session.complete')
  })

  // ── Jingle fires only on first summary entry ─────────────────

  test('a non-summary page (studying) plays its own light click, not the jingle', async () => {
    makeWrapper({ real_transition: true })
    await openSettingsPage()
    mockEmitSfx.mockClear()

    active_page_ref.value = null
    await nextTick()

    await vi.waitFor(() => expect(mockEmitSfx).toHaveBeenCalledWith('ui.press'))
    expect(mockEmitSfx).not.toHaveBeenCalledWith('session.complete')
  })

  test('the first arrival at the payout is not instant and plays the jingle', async () => {
    const { wrapper } = makeWrapper({ real_transition: true })
    let instant_at_enter_start
    mockEmitSfx.mockImplementation((name) => {
      if (name === 'session.complete') {
        instant_at_enter_start = wrapper
          .findAllComponents({ name: 'DialogCardPager' })
          .at(-1)
          .props('instant')
      }
    })
    await finishSession([])

    await vi.waitFor(() => expect(mockEmitSfx).toHaveBeenCalledWith('session.complete'))
    expect(instant_at_enter_start).toBe(false)
  })

  test('arriving at the stats page from the payout is instant and plays the light click, not the jingle', async () => {
    const { wrapper } = makeWrapper({ real_transition: true })
    await finishSession([])
    await vi.waitFor(() => expect(mockEmitSfx).toHaveBeenCalledWith('session.complete'))
    mockEmitSfx.mockClear()

    await openStatsPage(wrapper)

    expect(wrapper.findComponent({ name: 'DialogCardPager' }).props('instant')).toBe(true)
    await vi.waitFor(() => expect(mockEmitSfx).toHaveBeenCalledWith('ui.press'))
    expect(mockEmitSfx).not.toHaveBeenCalledWith('session.complete')
  })

  test('returning to the payout from the stats page is instant and does not replay the jingle', async () => {
    const { wrapper } = makeWrapper({ real_transition: true })
    await finishSession([])
    await vi.waitFor(() => expect(mockEmitSfx).toHaveBeenCalledWith('session.complete'))
    await openStatsPage(wrapper)
    mockEmitSfx.mockClear()

    summary_stage_ref.value = 'payout'
    await nextTick()
    await nextFrames()

    expect(wrapper.findComponent({ name: 'DialogCardPager' }).props('instant')).toBe(true)
    await vi.waitFor(() => expect(mockEmitSfx).toHaveBeenCalledWith('ui.press'))
    expect(mockEmitSfx).not.toHaveBeenCalledWith('session.complete')
  })

  test('returning to the stats page from a category page is instant and plays the light click, not the jingle again', async () => {
    const { wrapper } = makeWrapper({ real_transition: true })
    await finishSession([])
    await vi.waitFor(() => expect(mockEmitSfx).toHaveBeenCalledWith('session.complete'))

    await openCategoryPage()
    mockEmitSfx.mockClear()

    summary_category_ref.value = null
    await nextTick()
    await nextFrames()

    expect(wrapper.findComponent({ name: 'DialogCardPager' }).props('instant')).toBe(true)
    await vi.waitFor(() => expect(mockEmitSfx).toHaveBeenCalledWith('ui.press'))
    expect(mockEmitSfx).not.toHaveBeenCalledWith('session.complete')
  })

  describe('payout stage', () => {
    test('the header and toolbar are visible while studying', () => {
      const { wrapper } = makeWrapper()

      const header = wrapper.find('[data-testid="dialog-card-header"]')
      const toolbar = wrapper.find('[data-testid="dialog-card__toolbar"]')
      expect(header.isVisible()).toBe(true)
      expect(header.attributes('inert')).toBeUndefined()
      expect(toolbar.isVisible()).toBe(true)
      expect(toolbar.attributes('inert')).toBeUndefined()
    })

    test('the header and toolbar are hidden and inert during the payout', async () => {
      const { wrapper } = makeWrapper()

      await finishSession([])

      const header = wrapper.find('[data-testid="dialog-card-header"]')
      const toolbar = wrapper.find('[data-testid="dialog-card__toolbar"]')
      expect(header.isVisible()).toBe(false)
      expect(header.attributes('inert')).toBeDefined()
      expect(toolbar.isVisible()).toBe(false)
      expect(toolbar.attributes('inert')).toBeDefined()
    })

    test('the header and toolbar return once the stats page opens', async () => {
      const { wrapper } = makeWrapper()
      await finishSession([])

      await openStatsPage(wrapper)

      await vi.waitFor(() => {
        expect(wrapper.find('[data-testid="dialog-card-header"]').isVisible()).toBe(true)
        expect(wrapper.find('[data-testid="dialog-card__toolbar"]').isVisible()).toBe(true)
      })
      expect(wrapper.find('[data-testid="dialog-card-header"]').attributes('inert')).toBeUndefined()
    })

    test('the payout renders in its own stage, not in the outlet', async () => {
      const { wrapper } = makeWrapper()

      await finishSession([])

      const stage = wrapper.find('[data-testid="study-session__payout-stage"]')
      expect(stage.find('[data-testid="session-payout-stub"]').exists()).toBe(true)
      expect(
        wrapper
          .find('[data-testid="study-session__outlet"]')
          .find('[data-testid="session-payout-stub"]')
          .exists()
      ).toBe(false)
    })

    test('the payout stage is empty outside the payout', async () => {
      const { wrapper } = makeWrapper()
      await finishSession([])
      await openStatsPage(wrapper)

      const stage = wrapper.find('[data-testid="study-session__payout-stage"]')
      expect(stage.find('[data-testid="session-payout-stub"]').exists()).toBe(false)
    })

    test('the outlet pager is always instant, including on arrival at the payout', async () => {
      const { wrapper } = makeWrapper()
      const outlet_pager = () => wrapper.findAllComponents({ name: 'DialogCardPager' })[0]
      expect(outlet_pager().props('instant')).toBe(true)

      await finishSession([])

      expect(outlet_pager().props('instant')).toBe(true)
    })

    test('the payout pager is instant only once the payout has been seen', async () => {
      const { wrapper } = makeWrapper({ real_transition: true })
      const payout_pager = () => wrapper.findAllComponents({ name: 'DialogCardPager' }).at(-1)
      expect(payout_pager().props('instant')).toBe(false)

      await finishSession([])
      await vi.waitFor(() => expect(mockEmitSfx).toHaveBeenCalledWith('session.complete'))

      expect(payout_pager().props('instant')).toBe(true)
    })
  })

  // ── regression: outlet must not clip the swipe/drag animation ──────────────

  test('study-session__outlet does not carry overflow-hidden', () => {
    const { wrapper } = makeWrapper()
    const classes = wrapper.find('[data-testid="study-session__outlet"]').classes()
    expect(classes).not.toContain('overflow-hidden')
  })

  // ── header-after session-progress: floats out of flow, constant header height ─

  describe('header-after session-progress floats out of flow', () => {
    // Mounts the real session-progress (not the stub) so its own class bindings
    // — set by this view, not by session-progress itself — are observable.
    function mountWithRealProgress() {
      return mount(StudySession, {
        props: { deck_ids: [1] },
        global: {
          stubs: {
            SessionStudying: SessionStudyingStub,
            SessionPayout: SessionPayoutStub,
            SessionSummary: SessionSummaryStub,
            SessionSummaryCategory: SessionSummaryCategoryStub,
            SessionSettings: SessionSettingsStub,
            RatingButtons: RatingButtonsStub,
            UiProgressBar: defineComponent({
              name: 'UiProgressBar',
              props: ['value', 'max', 'label'],
              setup(props) {
                return () => h('div', { 'data-testid': 'progress-bar-stub' }, props.label ?? '')
              }
            })
          },
          provide: {
            [OVERLAY_CONTEXT_KEY]: {
              placement: ref('center'),
              close: vi.fn(),
              dismiss: vi.fn(),
              onCloseRequest: vi.fn(),
              entered: Promise.resolve()
            }
          }
        },
        attachTo: document.body
      })
    }

    test('renders absolute inset-x-0 top-0, contributing zero flow height', () => {
      const wrapper = mountWithRealProgress()
      const classes = wrapper.find('[data-testid="study-session__progress"]').classes()
      expect(classes).toContain('absolute')
      expect(classes).toContain('inset-x-0')
      expect(classes).toContain('top-0')
    })

    test('carries no invisible class while on the studying page', () => {
      const wrapper = mountWithRealProgress()
      expect(wrapper.find('[data-testid="study-session__progress"]').classes()).not.toContain(
        'invisible'
      )
    })

    test('is invisible while the settings page is active', async () => {
      const wrapper = mountWithRealProgress()
      active_page_ref.value = 'settings'
      await nextTick()
      expect(wrapper.find('[data-testid="study-session__progress"]').classes()).toContain(
        'invisible'
      )
    })

    test('keeps its pre-payout state while the payout hides the header', async () => {
      const wrapper = mountWithRealProgress()
      await finishSession([])
      expect(wrapper.find('[data-testid="study-session__progress"]').classes()).not.toContain(
        'invisible'
      )
    })

    test('is invisible on the stats page', async () => {
      const wrapper = mountWithRealProgress()
      await finishSession([])
      await openStatsPage(wrapper)
      expect(wrapper.find('[data-testid="study-session__progress"]').classes()).toContain(
        'invisible'
      )
    })

    test('is invisible on a summary category page', async () => {
      const wrapper = mountWithRealProgress()
      await finishSession([])
      await openCategoryPage()
      expect(wrapper.find('[data-testid="study-session__progress"]').classes()).toContain(
        'invisible'
      )
    })

    // Tailwind's stylesheet isn't loaded in this test's browser context (no
    // global CSS import in setup-browser.js), so `invisible`'s visibility:hidden
    // and `absolute`'s out-of-flow effect can't be measured via
    // getComputedStyle/getBoundingClientRect here — only the class bindings
    // driving them are assertable. See the Deferred coverage gap in the report.

    test('session-progress never renders an interactive control that could leak a click through invisible', async () => {
      const wrapper = mountWithRealProgress()
      active_page_ref.value = 'settings'
      await nextTick()

      const progress = wrapper.find('[data-testid="study-session__progress"]')
      expect(progress.findAll('button, a, input, [tabindex]')).toHaveLength(0)
    })
  })
})
