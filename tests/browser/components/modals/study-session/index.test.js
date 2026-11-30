import '@/styles/main.css'

import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { mount } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import { defineComponent, h, nextTick, ref } from 'vue'
import StudySession from '@/views/study-session/index.vue'
import { LAYER_CONTEXT_KEY as OVERLAY_CONTEXT_KEY } from '@/overlay/context'
import { motionStoreStub } from '@tests/fixtures/motion'
import { nextFrames } from '@tests/helpers/settle'
import { computedStyleOf } from '@tests/helpers/computed-style'
import { componentProp } from '@tests/helpers/component-prop'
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

// Deterministic replacement for the real GSAP-driven pane transition — the
// real one delays `onStart` (and the jingle it triggers) by 150ms, which
// `nextFrame`'s 2x rAF never reaches. Mirrors dialog-card-pager.test.js.
const { mockSessionPaneEnter, mockSessionPaneLeave } = vi.hoisted(() => {
  const landed = () => ({ then: (cb) => Promise.resolve().then(cb), eventCallback: () => {} })

  return {
    mockSessionPaneEnter: vi.fn((options) => () => {
      options?.onStart?.()
      return landed()
    }),
    mockSessionPaneLeave: vi.fn(() => landed())
  }
})

vi.mock('@/utils/animations/session-pane', () => ({
  sessionPaneEnter: mockSessionPaneEnter,
  sessionPaneLeave: mockSessionPaneLeave
}))

// Mock the session controller entirely — index.vue's own responsibility is the
// shell (header slots + phase/page switch), not the FSRS session itself. The
// controller's own orchestration is unit-tested directly elsewhere.
const {
  position_ref,
  results_ref,
  is_cover_ref,
  can_edit_ref,
  summary_editing_card_ref,
  selected_count_ref,
  session_decks_ref,
  editing_ref,
  saving_ref,
  current_index_ref,
  cards_ref,
  prefs_are_default_ref,
  session_earnings_ref,
  payout_tally_ref,
  mockShowStats,
  mockOpenCategory,
  mockBack,
  mockDismiss,
  mockStartSession,
  mockStartEdit,
  mockStopEdit,
  mockFlipEditingCard,
  mockOnMove,
  mockOnDelete,
  mockOpenSettings,
  mockResetToDefaults,
  mockToggleSelecting,
  mockSelectAllSummaryCards,
  mockOnDeleteSummarySelected,
  mockOnMoveSummarySelected,
  mockExit,
  controllerMock,
  capturedControllerOptions
} = await vi.hoisted(async () => {
  const { computed, ref } = await import('vue')

  const position_ref = ref({ phase: 'study', stage: 'studying', overlay: null })
  const results_ref = ref([])
  const is_cover_ref = ref(false)
  const can_edit_ref = ref(true)
  const summary_editing_card_ref = ref(undefined)
  const selected_count_ref = ref(0)
  const session_decks_ref = ref([{ id: 1, title: 'My Deck' }])
  const editing_ref = ref(false)
  const saving_ref = ref(false)
  const current_index_ref = ref(0)
  const cards_ref = ref([])
  const prefs_are_default_ref = ref(true)
  const session_earnings_ref = ref(null)
  const payout_tally_ref = ref({ correct: 0, total: 0, new_count: 0 })
  const mockShowStats = vi.fn(() => {
    position_ref.value = { phase: 'summary', view: { kind: 'stats' } }
  })
  const mockOpenCategory = vi.fn()
  const mockBack = vi.fn()
  const mockDismiss = vi.fn()
  const mockStartSession = vi.fn()
  const mockStartEdit = vi.fn()
  const mockStopEdit = vi.fn()
  const mockFlipEditingCard = vi.fn()
  const mockOnMove = vi.fn()
  const mockOnDelete = vi.fn()
  const mockOpenSettings = vi.fn()
  const mockResetToDefaults = vi.fn()
  const mockToggleSelecting = vi.fn()
  const mockSelectAllSummaryCards = vi.fn()
  const mockOnDeleteSummarySelected = vi.fn()
  const mockOnMoveSummarySelected = vi.fn()
  const captured_options = { current: null }
  const mockExit = vi.fn(() => captured_options.current.onClosed())

  const category_view = computed(() => {
    const position = position_ref.value
    return position.phase === 'summary' && position.view.kind === 'category' ? position.view : null
  })

  const intent_mocks = {
    edit: mockStartEdit,
    'stop-edit': mockStopEdit,
    'open-settings': mockOpenSettings,
    'show-stats': mockShowStats,
    back: mockBack,
    dismiss: mockDismiss,
    start: mockStartSession,
    exit: mockExit
  }
  const mockDispatch = vi.fn((input) => {
    if (input.type === 'intent') intent_mocks[input.intent.kind]?.()
  })

  const controllerMock = {
    context: {
      view: {
        position: position_ref,
        can_edit: can_edit_ref,
        editing: editing_ref,
        is_selecting: computed(() => category_view.value?.mode.kind === 'selecting'),
        open_category: computed(() => category_view.value?.category ?? null),
        results: results_ref,
        decks: session_decks_ref,
        is_cover: is_cover_ref,
        current_index: current_index_ref,
        cards: cards_ref,
        saving: saving_ref
      },
      dispatch: mockDispatch,
      selection: {
        selection: {
          selected_count: selected_count_ref,
          all_cards_selected: ref(false),
          clearSelectedCards: vi.fn()
        },
        onOpenCategory: mockOpenCategory,
        toggleSelecting: mockToggleSelecting,
        selectAll: mockSelectAllSummaryCards
      },
      writes: {
        active: { onMove: mockOnMove, onDelete: mockOnDelete },
        summary: {
          editing_card: summary_editing_card_ref,
          onDeleteSelected: mockOnDeleteSummarySelected,
          onMoveSelected: mockOnMoveSummarySelected
        }
      }
    },
    prefs: {
      is_default: prefs_are_default_ref,
      resetToDefaults: mockResetToDefaults
    },
    session_earnings: session_earnings_ref,
    payout_tally: payout_tally_ref,
    flipEditingCard: mockFlipEditingCard
  }

  return {
    position_ref,
    results_ref,
    is_cover_ref,
    can_edit_ref,
    summary_editing_card_ref,
    selected_count_ref,
    session_decks_ref,
    editing_ref,
    saving_ref,
    current_index_ref,
    cards_ref,
    prefs_are_default_ref,
    session_earnings_ref,
    payout_tally_ref,
    mockShowStats,
    mockOpenCategory,
    mockBack,
    mockDismiss,
    mockStartSession,
    mockStartEdit,
    mockStopEdit,
    mockFlipEditingCard,
    mockOnMove,
    mockOnDelete,
    mockOpenSettings,
    mockResetToDefaults,
    mockToggleSelecting,
    mockSelectAllSummaryCards,
    mockOnDeleteSummarySelected,
    mockOnMoveSummarySelected,
    controllerMock,
    mockExit,
    capturedControllerOptions: captured_options
  }
})

vi.mock('@/views/study-session/composables/session-controller', () => ({
  provideStudySessionController: (options) => {
    capturedControllerOptions.current = options
    return controllerMock
  }
}))

vi.mock('@/views/study-session/composables/study-session-context', () => ({
  useStudySessionContext: () => controllerMock.context
}))

vi.mock('@/views/study-session/composables/session-prefs', () => ({
  useInjectedSessionPrefs: () => controllerMock.prefs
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
  props: ['results', 'tally', 'earnings'],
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

function studyAt(stage, overlay = null) {
  return { phase: 'study', stage, overlay }
}

function categoryAt(mode = 'browsing', category = 'stuck') {
  const resolved_mode = typeof mode === 'string' ? { kind: mode } : mode
  return { phase: 'summary', view: { kind: 'category', category, mode: resolved_mode } }
}

async function moveTo(position) {
  position_ref.value = position
  await nextTick()
  await nextFrames()
}

/** Simulates the engine reaching "summary" — the shell's own transition into the summary phase. */
async function finishSession(results = []) {
  results_ref.value = results
  await moveTo({ phase: 'summary', view: { kind: 'payout' } })
}

async function openStatsPage(wrapper) {
  await wrapper.find('[data-testid="session-payout__stats-button"]').trigger('click')
  await nextTick()
  await nextFrames()
}

async function openSettingsPage() {
  await moveTo(studyAt(position_ref.value.stage, { kind: 'settings' }))
}

async function openCategoryPage(category = 'stuck') {
  await moveTo(categoryAt('browsing', category))
}

async function setCategoryMode(mode) {
  await moveTo(categoryAt(mode, position_ref.value.view.category))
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
    mockExit.mockClear()
    for (const mock of [
      mockShowStats,
      mockOpenCategory,
      mockBack,
      mockDismiss,
      mockStartSession,
      mockStartEdit,
      mockStopEdit,
      mockFlipEditingCard,
      mockOnMove,
      mockOnDelete,
      mockOpenSettings,
      mockResetToDefaults,
      mockToggleSelecting,
      mockSelectAllSummaryCards,
      mockOnDeleteSummarySelected,
      mockOnMoveSummarySelected
    ]) {
      mock.mockClear()
    }
    position_ref.value = studyAt('studying')
    results_ref.value = []
    is_cover_ref.value = false
    can_edit_ref.value = true
    summary_editing_card_ref.value = undefined
    selected_count_ref.value = 0
    session_decks_ref.value = [{ id: 1, title: 'My Deck' }]
    editing_ref.value = false
    saving_ref.value = false
    current_index_ref.value = 0
    cards_ref.value = []
    prefs_are_default_ref.value = true
    session_earnings_ref.value = null
    payout_tally_ref.value = { correct: 0, total: 0, new_count: 0 }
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
    test('renders "close" on the cover', () => {
      position_ref.value = studyAt('cover')
      const { wrapper } = makeWrapper()
      expect(wrapper.find('[data-testid="session-header__close"]').exists()).toBe(true)
    })

    test('renders "stop" while studying', () => {
      const { wrapper } = makeWrapper()
      expect(wrapper.find('[data-testid="session-header__stop"]').exists()).toBe(true)
    })

    test('renders "back" on the stats page', async () => {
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
      position_ref.value = studyAt('cover')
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
      await setCategoryMode({ kind: 'editing', card_id: 1 })

      expect(wrapper.find('[data-testid="session-summary__select-button"]').exists()).toBe(false)
    })

    test.each(['browsing', 'selecting'])(
      'pressing it while %s calls toggleSelecting',
      async (mode) => {
        const { wrapper } = makeWrapper()
        await finishSession([])
        await openCategoryPage()
        await setCategoryMode(mode)

        await wrapper.find('[data-testid="session-summary__select-button"]').trigger('click')

        expect(mockToggleSelecting).toHaveBeenCalledOnce()
      }
    )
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
      await setCategoryMode('selecting')

      expect(wrapper.find('[data-testid="session-summary__bulk-actions"]').exists()).toBe(true)
    })

    test('is absent on the summary stats page', async () => {
      const { wrapper } = makeWrapper()
      await finishSession([])
      await openStatsPage(wrapper)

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

    test('studying + editing: shows the flip/done footer, wired to flipEditingCard/stopEdit', async () => {
      const { wrapper } = makeWrapper()
      await moveTo(studyAt('studying', { kind: 'edit', card_id: 1 }))

      expect(wrapper.find('[data-testid="rating-buttons-stub"]').exists()).toBe(false)
      expect(wrapper.find('[data-testid="study-flip-done-footer"]').exists()).toBe(true)

      await wrapper.find('[data-testid="study-flip-done-footer__flip"]').trigger('click')
      expect(mockFlipEditingCard).toHaveBeenCalledOnce()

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

    test('category default (not selecting, not editing): shows the category close button, wired to exit', async () => {
      const { wrapper, close } = makeWrapper()
      await finishSession([])
      await openCategoryPage()

      const category_close = wrapper.find('[data-testid="session-summary-category__close"]')
      expect(category_close.exists()).toBe(true)

      await category_close.trigger('click')
      expect(mockExit).toHaveBeenCalledOnce()
      expect(close).toHaveBeenCalledOnce()
    })

    test('category editing: shows the flip/done footer, wired to flipEditingCard/stopEdit', async () => {
      const { wrapper } = makeWrapper()
      await finishSession([])
      await setCategoryMode({ kind: 'editing', card_id: 1 })

      expect(wrapper.find('[data-testid="session-summary-category__close"]').exists()).toBe(false)
      expect(wrapper.find('[data-testid="study-flip-done-footer"]').exists()).toBe(true)

      await wrapper.find('[data-testid="study-flip-done-footer__flip"]').trigger('click')
      expect(mockFlipEditingCard).toHaveBeenCalledOnce()

      await wrapper.find('[data-testid="study-flip-done-footer__done"]').trigger('click')
      expect(mockStopEdit).toHaveBeenCalledOnce()
    })

    test('category selecting: shows the bulk-actions bar, not the category close button', async () => {
      const { wrapper } = makeWrapper()
      await finishSession([])
      await setCategoryMode('selecting')

      expect(wrapper.find('[data-testid="session-summary__bulk-actions"]').exists()).toBe(true)
      expect(wrapper.find('[data-testid="session-summary-category__close"]').exists()).toBe(false)
    })
  })

  describe('header nav button', () => {
    test.each([
      ['studying', 'stop', () => moveTo(studyAt('studying'))],
      ['the cover', 'close', () => moveTo(studyAt('cover'))],
      ['settings', 'back', () => openSettingsPage()],
      ['the stats page', 'back', () => moveTo({ phase: 'summary', view: { kind: 'stats' } })],
      ['a category page', 'back', () => openCategoryPage()],
      ['a summary card editor', 'back', () => moveTo(categoryAt({ kind: 'editing', card_id: 1 }))]
    ])('on %s, the %s button calls back — never exits directly', async (_page, mode, go) => {
      const { wrapper, close } = makeWrapper()
      await go()

      await wrapper.find(`[data-testid="session-header__${mode}"]`).trigger('click')

      expect(mockBack).toHaveBeenCalledOnce()
      expect(mockDismiss).not.toHaveBeenCalled()
      expect(mockExit).not.toHaveBeenCalled()
      expect(close).not.toHaveBeenCalled()
    })

    test('during summary, the toolbar close button exits the session directly — close(), no sfx of its own', async () => {
      const { wrapper, close } = makeWrapper()
      await finishSession([])
      await openStatsPage(wrapper)

      await wrapper.find('[data-testid="session-summary__close"]').trigger('click')

      expect(mockBack).not.toHaveBeenCalled()
      expect(mockEmitSfx).not.toHaveBeenCalledWith('dialog.close')
      expect(mockExit).toHaveBeenCalledOnce()
      expect(close).toHaveBeenCalledOnce()
    })
  })

  describe('useModalRequestClose (backdrop/esc)', () => {
    test.each([
      ['studying', () => moveTo(studyAt('studying'))],
      ['settings over the cover', () => moveTo(studyAt('cover', { kind: 'settings' }))],
      ['settings mid-session', () => openSettingsPage()],
      ['a category page', () => openCategoryPage()],
      ['the payout', () => finishSession([])]
    ])('on %s, calls dismiss and vetoes the close', async (_page, go) => {
      const { close } = makeWrapper()
      await go()

      const result = requestVetoClose()

      expect(result).toBe(false)
      expect(mockDismiss).toHaveBeenCalledOnce()
      expect(mockBack).not.toHaveBeenCalled()
      expect(close).not.toHaveBeenCalled()
    })
  })

  // ── current_page: settings/category takes precedence over phase ─

  test('current_page renders the settings pane when the settings overlay is open', async () => {
    const { wrapper } = makeWrapper()
    await openSettingsPage()

    expect(wrapper.find('[data-testid="session-settings-stub"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="session-studying-stub"]').exists()).toBe(false)
  })

  test('current_page renders the summary-category pane when a category is open', async () => {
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

  test('the stats view renders the stats pane instead of the payout', async () => {
    const { wrapper } = makeWrapper()
    await finishSession([])
    await openStatsPage(wrapper)

    expect(wrapper.find('[data-testid="session-summary-stub"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="session-payout-stub"]').exists()).toBe(false)
  })

  test('the payout open-stats event calls showStats and shows the stats pane', async () => {
    const { wrapper } = makeWrapper()
    await finishSession([])

    await wrapper.find('[data-testid="session-payout__stats-button"]').trigger('click')
    await nextFrames()

    expect(mockShowStats).toHaveBeenCalledOnce()
    expect(wrapper.find('[data-testid="session-summary-stub"]').exists()).toBe(true)
  })

  test('the payout close event exits the session', async () => {
    const { wrapper, close } = makeWrapper()
    await finishSession([])

    await wrapper.find('[data-testid="payout-close-btn"]').trigger('click')

    expect(mockExit).toHaveBeenCalledOnce()
    expect(close).toHaveBeenCalledOnce()
  })

  test('the loading stage still renders the studying pane, not summary', async () => {
    position_ref.value = studyAt('loading')
    const { wrapper } = makeWrapper()
    await nextTick()

    expect(wrapper.find('[data-testid="session-studying-stub"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="session-summary-stub"]').exists()).toBe(false)
  })

  test('the cover stage still renders the studying pane, not summary', async () => {
    position_ref.value = studyAt('cover')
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

  test('controller payout_tally is forwarded to session-payout as its tally prop', async () => {
    const { wrapper } = makeWrapper()
    const tally = { correct: 3, total: 4, new_count: 1 }
    payout_tally_ref.value = tally

    await finishSession([])

    expect(wrapper.findComponent({ name: 'SessionPayout' }).props('tally')).toEqual(tally)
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

  test('summary open-category event calls the controller openCategory', async () => {
    const { wrapper } = makeWrapper()

    await finishSession([])
    await openStatsPage(wrapper)
    await wrapper.find('[data-testid="summary-open-category-btn"]').trigger('click')

    expect(mockOpenCategory).toHaveBeenCalledWith('stuck')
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

  test('the toolbar close button exits the session (no sfx of its own)', async () => {
    const { wrapper, close } = makeWrapper()

    await finishSession([])
    await openStatsPage(wrapper)
    await wrapper.find('[data-testid="session-summary__close"]').trigger('click')

    expect(mockEmitSfx).not.toHaveBeenCalledWith('dialog.close')
    expect(mockExit).toHaveBeenCalledOnce()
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

    await moveTo(studyAt('studying'))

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

    await vi.waitFor(() => expect(mockEmitSfx).toHaveBeenCalledWith('ui.press'))
    expect(mockEmitSfx).not.toHaveBeenCalledWith('session.complete')
  })

  test('returning to the payout from the stats page is instant and does not replay the jingle', async () => {
    const { wrapper } = makeWrapper({ real_transition: true })
    await finishSession([])
    await vi.waitFor(() => expect(mockEmitSfx).toHaveBeenCalledWith('session.complete'))
    await openStatsPage(wrapper)
    mockEmitSfx.mockClear()

    await moveTo({ phase: 'summary', view: { kind: 'payout' } })

    expect(componentProp(wrapper, 'DialogCardPager', 'instant', -1)).toBe(true)
    await vi.waitFor(() => expect(mockEmitSfx).toHaveBeenCalledWith('ui.press'))
    expect(mockEmitSfx).not.toHaveBeenCalledWith('session.complete')
  })

  test('returning to the stats page from a category page is instant and plays the light click, not the jingle again', async () => {
    makeWrapper({ real_transition: true })
    await finishSession([])
    await vi.waitFor(() => expect(mockEmitSfx).toHaveBeenCalledWith('session.complete'))

    await openCategoryPage()
    mockEmitSfx.mockClear()

    await moveTo({ phase: 'summary', view: { kind: 'stats' } })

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
      expect(componentProp(wrapper, 'DialogCardPager', 'instant', 0)).toBe(true)

      await finishSession([])

      expect(componentProp(wrapper, 'DialogCardPager', 'instant', 0)).toBe(true)
    })

    test('the payout pager is instant only once the payout has been seen', async () => {
      const { wrapper } = makeWrapper({ real_transition: true })
      expect(componentProp(wrapper, 'DialogCardPager', 'instant', -1)).toBe(false)

      await finishSession([])
      await vi.waitFor(() => expect(mockEmitSfx).toHaveBeenCalledWith('session.complete'))

      expect(componentProp(wrapper, 'DialogCardPager', 'instant', -1)).toBe(true)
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
    function progressVisibility(wrapper) {
      return computedStyleOf(wrapper, 'study-session__progress').visibility
    }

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

    test('is visible while on the studying page', () => {
      const wrapper = mountWithRealProgress()
      expect(progressVisibility(wrapper)).toBe('visible')
    })

    test('is invisible while the settings page is active', async () => {
      const wrapper = mountWithRealProgress()
      position_ref.value = studyAt('studying', { kind: 'settings' })
      await nextTick()
      expect(progressVisibility(wrapper)).toBe('hidden')
    })

    test('keeps its pre-payout state while the payout hides the header', async () => {
      const wrapper = mountWithRealProgress()
      await finishSession([])
      expect(progressVisibility(wrapper)).toBe('visible')
    })

    test('is invisible on the stats page', async () => {
      const wrapper = mountWithRealProgress()
      await finishSession([])
      await openStatsPage(wrapper)
      expect(progressVisibility(wrapper)).toBe('hidden')
    })

    test('is invisible on a summary category page', async () => {
      const wrapper = mountWithRealProgress()
      await finishSession([])
      await openCategoryPage()
      expect(progressVisibility(wrapper)).toBe('hidden')
    })

    // Tailwind's stylesheet isn't loaded in this test's browser context (no
    // global CSS import in setup-browser.js), so `invisible`'s visibility:hidden
    // and `absolute`'s out-of-flow effect can't be measured via
    // getComputedStyle/getBoundingClientRect here — only the class bindings
    // driving them are assertable. See the Deferred coverage gap in the report.

    test('session-progress never renders an interactive control that could leak a click through invisible', async () => {
      const wrapper = mountWithRealProgress()
      position_ref.value = studyAt('studying', { kind: 'settings' })
      await nextTick()

      const progress = wrapper.find('[data-testid="study-session__progress"]')
      expect(progress.findAll('button, a, input, [tabindex]')).toHaveLength(0)
    })
  })
})
