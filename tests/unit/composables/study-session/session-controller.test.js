import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { createApp, h, nextTick, ref } from 'vue'
import {
  provideStudySessionController,
  useInjectedStudySessionController
} from '@/views/study-session/composables/session-controller'

// ── Hoisted fakes for every sub-composable the controller orchestrates ────────
// session-controller.ts is a pure composition root: it wires the deck
// resolution, the deck-blind engine, card edit/preview/actions, review
// flushing, and the prefs seam, then provides the whole bundle. Every
// sub-composable already has its own dedicated unit test, so here they're
// faked out entirely — this suite exercises only the orchestration contract.

const { state, results, reviewed_count, is_cover, active_card, next_card, cards } =
  await vi.hoisted(async () => {
    const { ref } = await import('vue')
    return {
      state: ref('studying'),
      results: ref([]),
      reviewed_count: ref(0),
      is_cover: ref(false),
      active_card: ref({ id: 1, deck_id: 1 }),
      next_card: ref(undefined),
      cards: ref([])
    }
  })

const {
  mockReviewCard,
  mockAwaitFlip,
  mockRestoreCards,
  mockStartSession,
  mockSetCards,
  mockStartingSideForCard
} = vi.hoisted(() => ({
  mockReviewCard: vi.fn(),
  mockAwaitFlip: vi.fn().mockResolvedValue(undefined),
  mockRestoreCards: vi.fn(),
  mockStartSession: vi.fn(),
  mockSetCards: vi.fn(),
  // Mirrors the real engine's contract: the side resolves from the given
  // card's own deck (deck 2 -> 'back', everything else -> 'front'), stable
  // across repeated calls for the same card — the memoization the real
  // startingSideForCard performs is exercised directly in session-engine.test.js.
  mockStartingSideForCard: vi.fn((card) => (card?.deck_id === 2 ? 'back' : 'front'))
}))

const { capturedEngineDeps } = vi.hoisted(() => ({ capturedEngineDeps: { current: null } }))

vi.mock('@/views/study-session/composables/session-engine', () => ({
  useSessionEngine: (deps) => {
    capturedEngineDeps.current = deps
    return {
      state,
      current_card_side: ref('front'),
      display_side: ref('front'),
      cards,
      results,
      durableResults: () => results.value,
      reviewed_count,
      current_index: ref(0),
      is_starting_side: ref(true),
      active_card,
      active_card_preview: ref(undefined),
      next_card,
      is_cover,
      setCards: mockSetCards,
      restoreCards: mockRestoreCards,
      startSession: mockStartSession,
      startingSideForCard: mockStartingSideForCard,
      flipCurrentCard: vi.fn(),
      reviewCard: mockReviewCard,
      dropCard: vi.fn(),
      updateCard: vi.fn()
    }
  }
}))

const { capturedResolution } = vi.hoisted(() => ({ capturedResolution: { current: null } }))

vi.mock('@/views/study-session/deck-resolution', () => ({
  buildDeckResolution: (decksGetter, orderingGetter) => {
    const resolution = {
      appearanceFor: vi.fn(() => ({})),
      schedulerFor: vi.fn(),
      startingSideFor: vi.fn((deck_id) => (deck_id === 2 ? 'back' : 'front')),
      thresholdFor: vi.fn(() => 8),
      covers: { value: [] },
      orderCards: vi.fn((cards) => cards),
      _decksGetter: decksGetter,
      _orderingGetter: orderingGetter
    }
    capturedResolution.current = resolution
    return resolution
  },
  provideDeckResolution: vi.fn()
}))

vi.mock('@/views/study-session/composables/card-preview', () => ({
  useCardPreview: () => ({
    next_card_side: ref('front'),
    preview_style: ref({}),
    onDragProgress: vi.fn(),
    onNextCardFlipped: vi.fn(),
    awaitFlip: mockAwaitFlip
  })
}))

vi.mock('@/views/study-session/composables/card-edit', () => ({
  useCardEdit: () => ({
    editing: ref(false),
    saving: ref(false),
    start: vi.fn(),
    stop: vi.fn(),
    update: vi.fn()
  })
}))

const { capturedActiveCardActionsOptions } = vi.hoisted(() => ({
  capturedActiveCardActionsOptions: { current: null }
}))

vi.mock('@/views/study-session/composables/card-actions', () => ({
  useActiveCardActions: (options) => {
    capturedActiveCardActionsOptions.current = options
    return { onMove: vi.fn(), onDelete: vi.fn() }
  }
}))

const { capturedSummarySelectionOptions } = vi.hoisted(() => ({
  capturedSummarySelectionOptions: { current: null }
}))

vi.mock('@/views/study-session/composables/summary-selection', () => ({
  useSummarySelection: (options) => {
    capturedSummarySelectionOptions.current = options
    return {
      category_cards: ref([]),
      selection: {
        is_selecting: ref(false),
        selected_count: ref(0),
        all_cards_selected: ref(false),
        select_all_mode: ref(false),
        selected_card_ids: ref([]),
        enterSelection: vi.fn(),
        exitSelection: vi.fn(),
        selectCard: vi.fn(),
        deselectCard: vi.fn(),
        toggleSelectCard: vi.fn(),
        isCardSelected: vi.fn(() => false),
        clearSelectedCards: vi.fn(),
        filterSelected: vi.fn(() => [])
      },
      editing_card: ref(undefined),
      edit_saving: ref(false),
      startEdit: vi.fn(),
      stopEdit: vi.fn(),
      onEditUpdate: vi.fn(),
      selectAll: vi.fn(),
      onDeleteSelected: vi.fn(),
      onMoveSelected: vi.fn(),
      onDeleteCard: vi.fn(),
      onMoveCard: vi.fn(),
      onSelectCard: vi.fn()
    }
  }
}))

const { mockOnMissingDeck, capturedSessionCardsOptions } = vi.hoisted(() => ({
  mockOnMissingDeck: { current: null },
  capturedSessionCardsOptions: { current: null }
}))

vi.mock('@/views/study-session/composables/session-cards', () => ({
  useSessionCards: (options) => {
    mockOnMissingDeck.current = options.onMissingDeck
    capturedSessionCardsOptions.current = options
    return { loading: ref(false), sessionDecks: ref([]) }
  }
}))

const {
  mockShowAllRatings,
  mockShowRatingButtons,
  mockShowButtonPreview,
  mockShowCardPreview,
  mockMultiDeckOrdering,
  mockPrefsAreDefault,
  mockToggleRatings,
  mockResetToDefaults
} = await vi.hoisted(async () => {
  const { ref } = await import('vue')
  return {
    mockShowAllRatings: ref(false),
    mockShowRatingButtons: ref(true),
    mockShowButtonPreview: ref(false),
    mockShowCardPreview: ref(true),
    mockMultiDeckOrdering: ref('random'),
    mockPrefsAreDefault: ref(true),
    mockToggleRatings: vi.fn(),
    mockResetToDefaults: vi.fn()
  }
})

vi.mock('@/views/study-session/composables/session-prefs', () => ({
  useSessionPrefs: () => ({
    show_all_ratings: mockShowAllRatings,
    show_rating_buttons: mockShowRatingButtons,
    show_button_preview: mockShowButtonPreview,
    show_card_preview: mockShowCardPreview,
    multi_deck_ordering: mockMultiDeckOrdering,
    is_default: mockPrefsAreDefault,
    toggleRatings: mockToggleRatings,
    resetToDefaults: mockResetToDefaults
  })
}))

const { mockRatingTimes } = await vi.hoisted(async () => {
  const { ref } = await import('vue')
  return { mockRatingTimes: ref({ bare: {}, label: {} }) }
})

vi.mock('@/views/study-session/composables/rating-times', () => ({
  useRatingTimes: () => mockRatingTimes
}))

const { mockFlushDeckReviews, mockCloseSessionMutate } = vi.hoisted(() => ({
  mockFlushDeckReviews: vi.fn(),
  mockCloseSessionMutate: vi.fn()
}))

vi.mock('@/api/reviews', () => ({
  useFlushDeckReviews: () => mockFlushDeckReviews,
  useCloseStudySessionMutation: () => ({ mutate: mockCloseSessionMutate })
}))

const studyRewards = await vi.hoisted(async () => {
  const { ref } = await import('vue')
  return {
    passed: vi.fn(),
    restore: vi.fn(),
    finish: vi.fn(),
    earnings: ref(null),
    options: { current: null }
  }
})

vi.mock('@/views/study-session/composables/use-study-rewards', () => ({
  useStudyRewards: (options) => {
    studyRewards.options.current = options
    return {
      passed: studyRewards.passed,
      restore: studyRewards.restore,
      finish: studyRewards.finish,
      earnings: studyRewards.earnings
    }
  }
}))

// ── Host components so provide/inject has a component context ─────────────────

const mounted_apps = []

function makeController(overrides = {}) {
  const onClosed = vi.fn()
  let controller
  let injected

  const Child = {
    setup() {
      injected = useInjectedStudySessionController()
      return () => null
    }
  }

  const Parent = {
    setup() {
      controller = provideStudySessionController({ deck_ids: [1, 2], onClosed, ...overrides })
      return () => h(Child)
    }
  }

  const app = createApp({ render: () => h(Parent) })
  app.mount(document.createElement('div'))
  mounted_apps.push(app)

  return { controller, injected, onClosed, app }
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('session-controller', () => {
  beforeEach(() => {
    state.value = 'studying'
    results.value = []
    reviewed_count.value = 0
    is_cover.value = false
    active_card.value = { id: 1, deck_id: 1 }
    next_card.value = undefined
    cards.value = []
    mockReviewCard.mockClear()
    mockAwaitFlip.mockClear()
    mockRestoreCards.mockClear()
    mockStartSession.mockClear()
    mockSetCards.mockClear()
    mockStartingSideForCard.mockClear()
    mockFlushDeckReviews.mockClear()
    mockCloseSessionMutate.mockClear()
    studyRewards.passed.mockClear()
    studyRewards.restore.mockClear()
    studyRewards.finish.mockClear()
    studyRewards.earnings.value = null
    mockToggleRatings.mockClear()
    mockResetToDefaults.mockClear()
    mockShowAllRatings.value = false
    mockShowRatingButtons.value = true
    mockShowButtonPreview.value = false
    mockShowCardPreview.value = true
    mockMultiDeckOrdering.value = 'random'
    mockPrefsAreDefault.value = true
    mockRatingTimes.value = { bare: {}, label: {} }
    capturedEngineDeps.current = null
    sessionStorage.clear()
  })

  afterEach(() => {
    while (mounted_apps.length > 0) mounted_apps.pop().unmount()
  })

  // ── provide/inject wiring ────────────────────────────────────────────────

  test('useInjectedStudySessionController returns the same instance provideStudySessionController set up', () => {
    const { controller, injected, app } = makeController()
    expect(injected).toBe(controller)
    app.unmount()
  })

  test('useInjectedStudySessionController throws when nothing was provided above it', () => {
    const Orphan = {
      setup() {
        useInjectedStudySessionController()
        return () => null
      }
    }
    const app = createApp({ render: () => h(Orphan) })

    expect(() => app.mount(document.createElement('div'))).toThrow(
      'No StudySessionController provided above this component'
    )
  })

  // ── requestClose ─────────────────────────────────────────────────────────

  describe('requestClose', () => {
    test('calls onClosed (does not transition to summary) when is_cover is true', () => {
      is_cover.value = true
      reviewed_count.value = 5
      const { controller, onClosed } = makeController()

      controller.requestClose()

      expect(onClosed).toHaveBeenCalledOnce()
      expect(state.value).toBe('studying')
    })

    test('calls onClosed when reviewed_count is 0, even if is_cover is false', () => {
      is_cover.value = false
      reviewed_count.value = 0
      const { controller, onClosed } = makeController()

      controller.requestClose()

      expect(onClosed).toHaveBeenCalledOnce()
      expect(state.value).toBe('studying')
    })

    test('sets state to "summary" (not onClosed) when not is_cover and reviewed_count > 0', () => {
      is_cover.value = false
      reviewed_count.value = 2
      const { controller, onClosed } = makeController()

      controller.requestClose()

      expect(onClosed).not.toHaveBeenCalled()
      expect(state.value).toBe('summary')
    })

    // Quit is a second path into `summary` besides running out of cards — a
    // flush tied only to "the deck ran out of cards" would silently skip it.
    test('quitting after at least one rated card still triggers the deck flush', async () => {
      is_cover.value = false
      reviewed_count.value = 1
      const { controller } = makeController()

      controller.requestClose()
      await Promise.resolve()

      expect(mockFlushDeckReviews).toHaveBeenCalledTimes(1)
      expect(mockFlushDeckReviews).toHaveBeenCalledWith([1, 2])
    })
  })

  // ── review flush on reaching summary ───────────────────────

  describe('watch(state) — flush on the transition into summary', () => {
    test('flushes every session deck once state flips to "summary"', async () => {
      const { controller: _controller } = makeController()

      state.value = 'summary'
      await Promise.resolve()

      expect(mockFlushDeckReviews).toHaveBeenCalledTimes(1)
      expect(mockFlushDeckReviews).toHaveBeenCalledWith([1, 2])
    })

    test('does not flush when state changes to something other than "summary"', async () => {
      makeController()

      state.value = 'cover'
      await Promise.resolve()

      expect(mockFlushDeckReviews).not.toHaveBeenCalled()
    })

    // Guards against reintroducing a per-review flush/invalidation — rating
    // cards must not touch the deck-flush seam while still mid-session.
    test('rating cards while state stays "studying" flushes zero decks', async () => {
      state.value = 'studying'
      const { controller } = makeController()

      await controller.onCardReviewed('good')
      await controller.onCardReviewed('good')
      await controller.onCardReviewed('good')
      await Promise.resolve()

      expect(mockFlushDeckReviews).not.toHaveBeenCalled()
    })
  })

  // ── close-session fire, and the restored-into-summary guard ────────────────

  describe('closeSession firing', () => {
    test('fires closeSession.mutate exactly once with the session id on the studying → summary transition', async () => {
      makeController()

      capturedSessionCardsOptions.current.restore(['raw-card'], {
        session_id: 'sess-transition',
        deck_ids: [1, 2],
        card_ids: [1],
        results: [],
        completed: false
      })

      state.value = 'summary'
      await nextTick()

      expect(mockCloseSessionMutate).toHaveBeenCalledTimes(1)
      expect(mockCloseSessionMutate).toHaveBeenCalledWith('sess-transition')
    })

    test('fires closeSession.mutate on an early close (not is_cover, reviewed_count > 0)', async () => {
      is_cover.value = false
      reviewed_count.value = 2
      const { controller } = makeController()

      capturedSessionCardsOptions.current.restore(['raw-card'], {
        session_id: 'sess-early-close',
        deck_ids: [1, 2],
        card_ids: [1],
        results: [],
        completed: false
      })

      controller.requestClose()
      await nextTick()

      expect(state.value).toBe('summary')
      expect(mockCloseSessionMutate).toHaveBeenCalledTimes(1)
      expect(mockCloseSessionMutate).toHaveBeenCalledWith('sess-early-close')
    })

    test('does not fire closeSession.mutate on a restore that lands straight in a finished summary', async () => {
      state.value = 'summary'
      makeController()

      capturedSessionCardsOptions.current.restore(['raw-card'], {
        session_id: 'sess-restored',
        deck_ids: [1, 2],
        card_ids: [1],
        results: [],
        completed: true
      })
      await nextTick()

      expect(mockCloseSessionMutate).not.toHaveBeenCalled()
    })
  })

  describe('study rewards', () => {
    function restoreSession(session_id, { completed, results = [] }) {
      capturedSessionCardsOptions.current.restore(['raw-card'], {
        session_id,
        deck_ids: [1, 2],
        card_ids: [1],
        results,
        completed
      })
    }

    test('session_earnings is the study rewards earnings', async () => {
      const { controller } = makeController()

      expect(controller.session_earnings.value).toBeNull()

      studyRewards.earnings.value = { base: 2, bonus: 1, balance: 10 }
      await nextTick()

      expect(controller.session_earnings.value).toEqual({ base: 2, bonus: 1, balance: 10 })
    })

    test('reads the session id and the restored-into-summary flag live', async () => {
      makeController()

      restoreSession('sess-restored', { completed: true })

      expect(studyRewards.options.current.session_id.value).toBe('sess-restored')
      expect(studyRewards.options.current.restored_into_summary.value).toBe(true)
    })

    test('finishes the rewards once on the studying to summary transition', async () => {
      makeController()
      restoreSession('sess-fresh', { completed: false })

      state.value = 'summary'
      await nextTick()

      expect(studyRewards.finish).toHaveBeenCalledTimes(1)
    })

    test('does not finish the rewards on a restore into an already-finished summary', async () => {
      state.value = 'summary'
      makeController()
      restoreSession('sess-restored', { completed: true })
      await nextTick()

      expect(studyRewards.finish).not.toHaveBeenCalled()
    })

    test('recovers the restored cards and results into the rewards on a mid-session restore', () => {
      makeController()
      const results = [{ card_id: 1, passed: true }]

      restoreSession('sess-mid', { completed: false, results })

      expect(studyRewards.restore).toHaveBeenCalledWith({
        cards: ['raw-card'],
        results,
        completed: false
      })
    })

    test('recovers the rewards with completed true when the restore lands in a finished summary', () => {
      makeController()
      const results = [{ card_id: 1, passed: true }]

      restoreSession('sess-done', { completed: true, results })

      expect(studyRewards.restore).toHaveBeenCalledWith({
        cards: ['raw-card'],
        results,
        completed: true
      })
    })

    test('reports the reviewed card and its grade to the rewards', async () => {
      active_card.value = { id: 7, deck_id: 1 }
      const { controller } = makeController()

      await controller.onCardReviewed('good')

      expect(studyRewards.passed).toHaveBeenCalledWith({ id: 7, deck_id: 1 }, 'good')
    })

    test('reports nothing to the rewards when no grade was given', async () => {
      const { controller } = makeController()

      await controller.onCardReviewed(undefined)

      expect(studyRewards.passed).not.toHaveBeenCalled()
    })

    test('reports nothing to the rewards when the review is a no-op', async () => {
      state.value = 'summary'
      const { controller } = makeController()

      await controller.onCardReviewed('good')

      expect(studyRewards.passed).not.toHaveBeenCalled()
    })
  })

  // ── onCardReviewed no-op guards ──────────────────────────────────────────

  describe('onCardReviewed', () => {
    test('is a no-op when there is no active_card.value.id', async () => {
      active_card.value = { id: undefined, deck_id: 1 }
      const { controller } = makeController()

      await controller.onCardReviewed('good')

      expect(mockReviewCard).not.toHaveBeenCalled()
    })

    test('is a no-op when state is not "studying"', async () => {
      state.value = 'summary'
      const { controller } = makeController()

      await controller.onCardReviewed('good')

      expect(mockReviewCard).not.toHaveBeenCalled()
    })

    test('reviews the card when active_card has an id and state is "studying"', async () => {
      active_card.value = { id: 1, deck_id: 1 }
      state.value = 'studying'
      const { controller } = makeController()

      await controller.onCardReviewed('good')

      expect(mockReviewCard).toHaveBeenCalledWith('good')
    })

    test('awaits the flip animation, resolved to the next card own deck side, before reviewing', async () => {
      active_card.value = { id: 1, deck_id: 1 }
      state.value = 'studying'
      next_card.value = { id: 2, deck_id: 2 }
      const { controller } = makeController()

      await controller.onCardReviewed('good')

      // startingSideForCard is called with the next card (deck 2 -> 'back') —
      // the engine mock resolves deck 2 to 'back'.
      expect(mockStartingSideForCard).toHaveBeenCalledWith(next_card.value)
      expect(mockAwaitFlip).toHaveBeenCalledWith('back')
      expect(mockReviewCard).toHaveBeenCalledWith('good')
    })
  })

  // ── toggleRatings ──────────────────────────────────────────

  test('toggleRatings delegates to the session-prefs seam', () => {
    const { controller } = makeController()
    controller.toggleRatings()
    expect(mockToggleRatings).toHaveBeenCalledOnce()
  })

  test('resetToDefaults delegates to the session-prefs seam', () => {
    const { controller } = makeController()
    controller.resetToDefaults()
    expect(mockResetToDefaults).toHaveBeenCalledOnce()
  })

  // ── settings page state ─────────────────────────────────────────────────

  test('active_page starts as null', () => {
    const { controller } = makeController()
    expect(controller.active_page.value).toBeNull()
  })

  test('openSettings sets active_page to "settings"', () => {
    const { controller } = makeController()
    controller.openSettings()
    expect(controller.active_page.value).toBe('settings')
  })

  test('closeSettings returns active_page to null', () => {
    const { controller } = makeController()
    controller.openSettings()
    controller.closeSettings()
    expect(controller.active_page.value).toBeNull()
  })

  // ── summary category page state ──────────────────────────────

  test('summary_category starts as null', () => {
    const { controller } = makeController()
    expect(controller.summary_category.value).toBeNull()
  })

  test('openSummaryCategory sets summary_category to the given category', () => {
    const { controller } = makeController()
    controller.openSummaryCategory('stuck')
    expect(controller.summary_category.value).toBe('stuck')
  })

  test('closeSummaryCategory returns summary_category to null', () => {
    const { controller } = makeController()
    controller.openSummaryCategory('stuck')
    controller.closeSummaryCategory()
    expect(controller.summary_category.value).toBeNull()
  })

  // ── useSummarySelection wiring ───────────────────────────────

  test('useSummarySelection receives the engine cards/results, the summary_category ref, thresholdFor, updateCard, and dropCard', () => {
    cards.value = [{ id: 1, deck_id: 1 }]
    results.value = [{ card_id: 1, passed: true }]
    const { controller } = makeController()

    const opts = capturedSummarySelectionOptions.current
    expect(opts.cards.value).toEqual(cards.value)
    expect(opts.results.value).toEqual(results.value)
    expect(opts.thresholdFor).toBe(capturedResolution.current.thresholdFor)

    controller.openSummaryCategory('stuck')
    expect(opts.category.value).toBe('stuck')
  })

  test('useSummarySelection closeCategory is wired to closeSummaryCategory', () => {
    const { controller } = makeController()
    controller.openSummaryCategory('stuck')

    capturedSummarySelectionOptions.current.closeCategory()

    expect(controller.summary_category.value).toBeNull()
  })

  // Editing a card is a sub-state of an open category, not a page of its own —
  // starting/stopping it never touches summary_category, so closing the editor
  // always lands back on the same category page (no back-stack to pop).
  test('starting and stopping a summary card edit does not change or close the open category', () => {
    const { controller } = makeController()
    controller.openSummaryCategory('stuck')

    controller.startSummaryEdit(1)
    expect(controller.summary_category.value).toBe('stuck')

    controller.stopSummaryEdit()
    expect(controller.summary_category.value).toBe('stuck')
  })

  test('exposes the summary selection surface from useSummarySelection', () => {
    const { controller } = makeController()

    expect(controller.summary_category_cards).toBeDefined()
    expect(controller.summary_selection).toBeDefined()
    expect(controller.summary_editing_card).toBeDefined()
    expect(typeof controller.startSummaryEdit).toBe('function')
    expect(typeof controller.stopSummaryEdit).toBe('function')
    expect(typeof controller.onSummaryEditUpdate).toBe('function')
    expect(typeof controller.selectAllSummaryCards).toBe('function')
    expect(typeof controller.onDeleteSummarySelected).toBe('function')
    expect(typeof controller.onMoveSummarySelected).toBe('function')
    expect(typeof controller.onDeleteSummaryCard).toBe('function')
    expect(typeof controller.onMoveSummaryCard).toBe('function')
    expect(typeof controller.onSelectSummaryCard).toBe('function')
  })

  test('exposes rating_times from useRatingTimes verbatim', () => {
    mockRatingTimes.value = { bare: { 1: '1d' }, label: { 1: 'Study again in 1 day' } }
    const { controller } = makeController()
    expect(controller.rating_times.value).toEqual(mockRatingTimes.value)
  })

  // ── can_edit ─────────────────────────────────────────────────────────────

  test('can_edit is true only when not loading, not editing, and not is_cover', () => {
    is_cover.value = false
    const { controller } = makeController()
    expect(controller.can_edit.value).toBe(true)
  })

  test('can_edit is false while is_cover is true', () => {
    is_cover.value = true
    const { controller } = makeController()
    expect(controller.can_edit.value).toBe(false)
  })

  // ── onMissingDeck wiring: passed straight through to onClosed ──────────────

  test('useSessionCards onMissingDeck calls onClosed', () => {
    const { onClosed } = makeController()

    mockOnMissingDeck.current()

    expect(onClosed).toHaveBeenCalledOnce()
  })

  // ── getter wiring passed to sub-composables ─────────────────────────────────

  test('useActiveCardActions deck_id getter reads active_card.value.deck_id', () => {
    active_card.value = { id: 1, deck_id: 42 }
    makeController()

    expect(capturedActiveCardActionsOptions.current.deck_id()).toBe(42)
  })

  test('useSessionCards deckIds getter reads from the deck_ids option', () => {
    makeController({ deck_ids: [10, 20] })

    expect(capturedSessionCardsOptions.current.deckIds()).toEqual([10, 20])
  })

  // ── engine deps: injected deck-resolution accessors, seed = engine.setCards ─

  test('the engine is wired to the deck-resolution schedulerFor/startingSideFor/orderCards accessors', () => {
    makeController()

    expect(capturedEngineDeps.current.schedulerFor).toBe(capturedResolution.current.schedulerFor)
    expect(capturedEngineDeps.current.startingSideFor).toBe(
      capturedResolution.current.startingSideFor
    )
    expect(capturedEngineDeps.current.orderCards).toBe(capturedResolution.current.orderCards)
  })

  test('buildDeckResolution receives the multi_deck_ordering pref as its ordering getter', () => {
    mockMultiDeckOrdering.value = 'even_spread'
    makeController()

    expect(capturedResolution.current._orderingGetter()).toBe('even_spread')
  })

  test('useSessionCards seed calls through to engine.setCards with the given cards', () => {
    makeController()

    const cards_arg = [{ id: 1 }]
    capturedSessionCardsOptions.current.seed(cards_arg)

    expect(mockSetCards).toHaveBeenCalledWith(cards_arg)
  })

  // ── session identity: minted fresh on seed, reused on restore ────────────────

  describe('session_id', () => {
    test('a fresh seed mints a new UUID via crypto.randomUUID before seeding the engine', () => {
      const uuid_spy = vi
        .spyOn(crypto, 'randomUUID')
        .mockReturnValue('11111111-0000-4000-8000-000000000000')
      makeController()

      capturedSessionCardsOptions.current.seed([{ id: 1 }])

      expect(uuid_spy).toHaveBeenCalledOnce()
      expect(capturedEngineDeps.current.sessionId()).toBe('11111111-0000-4000-8000-000000000000')
      uuid_spy.mockRestore()
    })

    test('persist() writes the freshly-minted session_id after a seed', async () => {
      const uuid_spy = vi
        .spyOn(crypto, 'randomUUID')
        .mockReturnValue('22222222-0000-4000-8000-000000000000')
      makeController({ deck_ids: [1] })
      capturedSessionCardsOptions.current.seed([{ id: 1 }])

      capturedEngineDeps.current.onChange()
      await nextTick()

      const persisted = JSON.parse(sessionStorage.getItem('study-session'))
      expect(persisted.session_id).toBe('22222222-0000-4000-8000-000000000000')
      uuid_spy.mockRestore()
    })

    test('onRestore reuses the persisted session_id rather than minting a new one', () => {
      const uuid_spy = vi.spyOn(crypto, 'randomUUID')
      makeController()

      capturedSessionCardsOptions.current.restore(['raw-card'], {
        session_id: '33333333-0000-4000-8000-000000000000',
        card_ids: [1],
        results: [],
        completed: false
      })

      expect(uuid_spy).not.toHaveBeenCalled()
      expect(capturedEngineDeps.current.sessionId()).toBe('33333333-0000-4000-8000-000000000000')
      uuid_spy.mockRestore()
    })
  })

  // ── onRestore: refresh-restore drops the user back into the card, not the cover ─

  test('onRestore calls restoreCards and, when not landing on summary, resumes silently', () => {
    state.value = 'studying'
    makeController()

    const persisted = {
      session_id: '44444444-0000-4000-8000-000000000000',
      card_ids: [1],
      results: [],
      completed: false
    }
    capturedSessionCardsOptions.current.restore(['raw-card'], persisted)

    expect(mockRestoreCards).toHaveBeenCalledWith(['raw-card'], {
      card_ids: [1],
      results: [],
      completed: false
    })
    expect(mockStartSession).toHaveBeenCalledWith({ silent: true })
  })

  test('onRestore does not resume when the engine lands on "summary"', () => {
    state.value = 'summary'
    makeController()

    capturedSessionCardsOptions.current.restore(['raw-card'], {
      session_id: '55555555-0000-4000-8000-000000000000',
      card_ids: [1],
      results: [],
      completed: true
    })

    expect(mockRestoreCards).toHaveBeenCalled()
    expect(mockStartSession).not.toHaveBeenCalled()
  })

  // ── persist contract: onChange writes {deck_ids, card_ids, results, completed} ─

  test('engine onChange persists {deck_ids, card_ids, results, completed} via the persisted-session ref', async () => {
    cards.value = [{ id: 1 }, { id: 2 }]
    results.value = [{ card_id: 1, passed: true }]
    state.value = 'studying'
    makeController({ deck_ids: [7, 8] })

    capturedEngineDeps.current.onChange()
    await nextTick()

    // The controller's persist() writes through usePersistedSession — assert
    // the write landed in sessionStorage under the shared storage key.
    const persisted = JSON.parse(sessionStorage.getItem('study-session'))
    expect(persisted).toEqual({
      session_id: '',
      deck_ids: [7, 8],
      card_ids: [1, 2],
      results: [{ card_id: 1, passed: true }],
      completed: false
    })
  })

  test('persist marks completed:true once state reaches "summary"', async () => {
    state.value = 'summary'
    makeController({ deck_ids: [1] })

    capturedEngineDeps.current.onChange()
    await nextTick()

    const persisted = JSON.parse(sessionStorage.getItem('study-session'))
    expect(persisted.completed).toBe(true)
  })

  // ── active card handle: fling/el seam ───────────────────────────────────────

  describe('active card handle', () => {
    test('flingActiveCard reaches the registered card handle with the given grade', () => {
      const { controller } = makeController()
      const handle = { fling: vi.fn(), el: vi.fn() }
      controller.registerActiveCard(handle)

      controller.flingActiveCard('good')

      expect(handle.fling).toHaveBeenCalledWith('good')
    })

    test('flingActiveCard is a no-op when no card is registered', () => {
      const { controller } = makeController()

      expect(() => controller.flingActiveCard('good')).not.toThrow()
    })

    test('activeCardEl reads the registered handle’s el()', () => {
      const { controller } = makeController()
      const el = document.createElement('div')
      controller.registerActiveCard({ fling: vi.fn(), el: () => el })

      expect(controller.activeCardEl()).toBe(el)
    })

    test('activeCardEl is undefined when no card is registered', () => {
      const { controller } = makeController()

      expect(controller.activeCardEl()).toBeUndefined()
    })

    // A stale card unregistering must not clear the newer card's live handle.
    test('unregistering a stale handle after a newer one registered leaves the newer handle intact', () => {
      const { controller } = makeController()
      const old_handle = { fling: vi.fn(), el: vi.fn() }
      const new_handle = { fling: vi.fn(), el: vi.fn() }

      controller.registerActiveCard(old_handle)
      controller.registerActiveCard(new_handle)
      controller.unregisterActiveCard(old_handle)

      controller.flingActiveCard('good')
      expect(new_handle.fling).toHaveBeenCalledWith('good')
      expect(old_handle.fling).not.toHaveBeenCalled()
    })

    test('unregistering the current handle clears it', () => {
      const { controller } = makeController()
      const handle = { fling: vi.fn(), el: vi.fn() }
      controller.registerActiveCard(handle)

      controller.unregisterActiveCard(handle)

      expect(() => controller.flingActiveCard('good')).not.toThrow()
      expect(handle.fling).not.toHaveBeenCalled()
    })
  })

  // ── summary editor handle: flip seam ────────────────────────────────────────

  describe('summary editor handle', () => {
    test('flipSummaryEditingCard reaches the registered editor handle', () => {
      const { controller } = makeController()
      const handle = { flip: vi.fn() }
      controller.registerSummaryEditor(handle)

      controller.flipSummaryEditingCard()

      expect(handle.flip).toHaveBeenCalledOnce()
    })

    test('flipSummaryEditingCard is a no-op when no editor is registered', () => {
      const { controller } = makeController()

      expect(() => controller.flipSummaryEditingCard()).not.toThrow()
    })

    test('unregistering the editor handle on unmount clears it', () => {
      const { controller } = makeController()
      const handle = { flip: vi.fn() }
      controller.registerSummaryEditor(handle)

      controller.unregisterSummaryEditor(handle)

      controller.flipSummaryEditingCard()
      expect(handle.flip).not.toHaveBeenCalled()
    })

    test('unregistering a stale editor handle after a newer one registered leaves the newer handle intact', () => {
      const { controller } = makeController()
      const old_handle = { flip: vi.fn() }
      const new_handle = { flip: vi.fn() }

      controller.registerSummaryEditor(old_handle)
      controller.registerSummaryEditor(new_handle)
      controller.unregisterSummaryEditor(old_handle)

      controller.flipSummaryEditingCard()
      expect(new_handle.flip).toHaveBeenCalledOnce()
      expect(old_handle.flip).not.toHaveBeenCalled()
    })
  })
})
