import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { createApp, h, nextTick, ref } from 'vue'
import { provideStudySessionController } from '@/views/study-session/composables/session-controller'
import { useInjectedSessionNavigator } from '@/views/study-session/composables/session-navigator'
import { useInjectedSessionStudy } from '@/views/study-session/composables/session-study'

// ── Hoisted fakes for every sub-composable the controller orchestrates ────────
// session-controller.ts is a pure composition root: it wires the deck
// resolution, the deck-blind engine, card edit/preview/actions, review
// flushing, and the prefs seam, then provides the whole bundle. Every
// sub-composable already has its own dedicated unit test, so here they're
// faked out entirely — this suite exercises only the orchestration contract.

const { state, is_ending, results, reviewed_count, is_cover, active_card, next_card, cards } =
  await vi.hoisted(async () => {
    const { ref } = await import('vue')
    return {
      state: ref('studying'),
      is_ending: ref(false),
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
  mockStop,
  mockFlipCurrentCard,
  mockStartingSideForCard
} = vi.hoisted(() => ({
  mockReviewCard: vi.fn(),
  mockAwaitFlip: vi.fn().mockResolvedValue(undefined),
  mockRestoreCards: vi.fn(),
  mockStartSession: vi.fn(),
  mockSetCards: vi.fn(),
  mockStop: vi.fn(),
  mockFlipCurrentCard: vi.fn(),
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
      is_ending,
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
      flipCurrentCard: mockFlipCurrentCard,
      stop: mockStop,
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
    saving: ref(false),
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

const { capturedSummarySelectionOptions, capturedSummarySelection, mockProvideSummarySelection } =
  vi.hoisted(() => ({
    capturedSummarySelectionOptions: { current: null },
    capturedSummarySelection: { current: null },
    mockProvideSummarySelection: vi.fn()
  }))

vi.mock('@/views/study-session/composables/summary-selection', () => ({
  provideSummarySelection: mockProvideSummarySelection,
  useSummarySelection: (options) => {
    capturedSummarySelectionOptions.current = options
    capturedSummarySelection.current = {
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
      onEditUpdate: vi.fn(),
      selectAll: vi.fn(),
      onDeleteSelected: vi.fn(),
      onMoveSelected: vi.fn(),
      onDeleteCard: vi.fn(),
      onMoveCard: vi.fn(),
      onSelectCard: vi.fn(),
      registerEditor: vi.fn(),
      unregisterEditor: vi.fn(),
      flipEditor: vi.fn(),
      onOpenCategory: vi.fn((category) => options.openCategory(category)),
      toggleSelecting: vi.fn()
    }
    return capturedSummarySelection.current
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
  mockResetToDefaults,
  mockProvideSessionPrefs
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
    mockResetToDefaults: vi.fn(),
    mockProvideSessionPrefs: vi.fn()
  }
})

vi.mock('@/views/study-session/composables/session-prefs', () => ({
  provideSessionPrefs: mockProvideSessionPrefs,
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
    snapshot: vi.fn(() => ({ close_call_card_ids: [] })),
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
      snapshot: studyRewards.snapshot,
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
      injected = { navigator: useInjectedSessionNavigator(), study: useInjectedSessionStudy() }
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
    is_ending.value = false
    results.value = []
    reviewed_count.value = 0
    is_cover.value = false
    active_card.value = { id: 1, deck_id: 1 }
    next_card.value = undefined
    cards.value = []
    mockReviewCard.mockClear()
    mockAwaitFlip.mockClear()
    mockStartSession.mockClear()
    mockSetCards.mockClear()
    mockFlipCurrentCard.mockClear()
    mockStop.mockReset()
    mockStop.mockImplementation(() => {
      state.value = 'summary'
      capturedEngineDeps.current.onEnded()
    })
    mockRestoreCards.mockReset()
    mockRestoreCards.mockImplementation((_raw, persisted) => {
      if (!persisted.completed) return

      state.value = 'summary'
      capturedEngineDeps.current.onEnded()
    })
    mockStartingSideForCard.mockClear()
    mockFlushDeckReviews.mockClear()
    mockCloseSessionMutate.mockClear()
    studyRewards.passed.mockClear()
    studyRewards.restore.mockClear()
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

  test('the navigator and study contexts inject the instances provideStudySessionController set up', () => {
    const { controller, injected, app } = makeController()
    expect(injected.navigator).toBe(controller.navigator)
    expect(injected.study).toBe(controller.study)
    app.unmount()
  })

  test('provides the summary selection and the prefs as their own contexts', () => {
    const { controller } = makeController()

    expect(controller.summary).toBe(capturedSummarySelection.current)
    expect(mockProvideSummarySelection).toHaveBeenCalledWith(controller.summary)
    expect(mockProvideSessionPrefs).toHaveBeenCalledWith(controller.prefs)
  })

  test.each([
    ['useInjectedSessionNavigator', useInjectedSessionNavigator, 'No SessionNavigator provided'],
    ['useInjectedSessionStudy', useInjectedSessionStudy, 'No SessionStudy provided']
  ])('%s throws when nothing was provided above it', (_name, useInjected, message) => {
    const Orphan = {
      setup() {
        useInjected()
        return () => null
      }
    }
    const app = createApp({ render: () => h(Orphan) })

    expect(() => app.mount(document.createElement('div'))).toThrow(message)
  })

  describe('back while studying', () => {
    test('calls onClosed (does not transition to summary) on the cover', () => {
      state.value = 'cover'
      reviewed_count.value = 5
      const { controller, onClosed } = makeController()

      controller.navigator.back()

      expect(onClosed).toHaveBeenCalledOnce()
      expect(mockStop).not.toHaveBeenCalled()
      expect(state.value).toBe('cover')
    })

    test('calls onClosed when reviewed_count is 0, even while studying', () => {
      reviewed_count.value = 0
      const { controller, onClosed } = makeController()

      controller.navigator.back()

      expect(onClosed).toHaveBeenCalledOnce()
      expect(state.value).toBe('studying')
    })

    test('stops the engine (not onClosed) while studying with reviewed_count > 0', () => {
      reviewed_count.value = 2
      const { controller, onClosed } = makeController()

      controller.navigator.back()

      expect(onClosed).not.toHaveBeenCalled()
      expect(mockStop).toHaveBeenCalledOnce()
    })

    test('quitting after at least one rated card still triggers the deck flush', async () => {
      reviewed_count.value = 1
      const { controller } = makeController()

      controller.navigator.back()
      await Promise.resolve()

      expect(mockFlushDeckReviews).toHaveBeenCalledTimes(1)
      expect(mockFlushDeckReviews).toHaveBeenCalledWith([1, 2])
    })

    test('calls onClosed from the summary payout', () => {
      state.value = 'summary'
      reviewed_count.value = 3
      const { controller, onClosed } = makeController()

      controller.navigator.back()

      expect(onClosed).toHaveBeenCalledOnce()
      expect(mockStop).not.toHaveBeenCalled()
    })
  })

  // ── review flush on reaching summary ───────────────────────

  describe('onEnded — flush when the engine signals the end', () => {
    test('flushes every session deck once the engine signals the end', () => {
      makeController()

      capturedEngineDeps.current.onEnded()

      expect(mockFlushDeckReviews).toHaveBeenCalledTimes(1)
      expect(mockFlushDeckReviews).toHaveBeenCalledWith([1, 2])
    })

    test('does not flush on a state change the engine did not signal as the end', async () => {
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

      await controller.study.onCardReviewed('good')
      await controller.study.onCardReviewed('good')
      await controller.study.onCardReviewed('good')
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

      capturedEngineDeps.current.onEnded()

      expect(mockCloseSessionMutate).toHaveBeenCalledTimes(1)
      expect(mockCloseSessionMutate).toHaveBeenCalledWith('sess-transition')
    })

    test('fires closeSession.mutate on an early close (studying, reviewed_count > 0)', async () => {
      reviewed_count.value = 2
      const { controller } = makeController()

      capturedSessionCardsOptions.current.restore(['raw-card'], {
        session_id: 'sess-early-close',
        deck_ids: [1, 2],
        card_ids: [1],
        results: [],
        completed: false
      })

      controller.navigator.back()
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

      const earnings = { pass_clips: 2, close_calls: 1, hot_streaks: 0, balance: 10, settled: true }
      studyRewards.earnings.value = earnings
      await nextTick()

      expect(controller.session_earnings.value).toEqual(earnings)
    })

    test('reads the session id live', async () => {
      makeController()

      restoreSession('sess-restored', { completed: true })

      expect(studyRewards.options.current.session_id()).toBe('sess-restored')
    })

    test("reads a card's retrievability from its own deck's scheduler", () => {
      makeController()
      const get_retrievability = vi.fn(() => 0.42)
      capturedResolution.current.schedulerFor.mockReturnValue({ get_retrievability })
      const review = { state: 2 }

      const retrievability = studyRewards.options.current.retrievabilityOf({
        id: 3,
        deck_id: 5,
        review
      })

      expect(retrievability).toBe(0.42)
      expect(capturedResolution.current.schedulerFor).toHaveBeenCalledWith(5)
      expect(get_retrievability).toHaveBeenCalledWith(review, expect.any(Date), false)
    })

    test('a card with no review has no retrievability', () => {
      makeController()

      expect(studyRewards.options.current.retrievabilityOf({ id: 3, deck_id: 5 })).toBeUndefined()
    })

    test('records the pass before the engine reviews the card', async () => {
      active_card.value = { id: 7, deck_id: 1 }
      const { controller } = makeController()

      await controller.study.onCardReviewed('good')

      const [passed_order] = studyRewards.passed.mock.invocationCallOrder
      const [review_order] = mockReviewCard.mock.invocationCallOrder
      expect(passed_order).toBeLessThan(review_order)
    })

    test('reports the reviewed card and its grade to the rewards', async () => {
      active_card.value = { id: 7, deck_id: 1 }
      const { controller } = makeController()

      await controller.study.onCardReviewed('good')

      expect(studyRewards.passed).toHaveBeenCalledWith({ id: 7, deck_id: 1 }, 'good')
    })

    test('reports nothing to the rewards when no grade was given', async () => {
      const { controller } = makeController()

      await controller.study.onCardReviewed(undefined)

      expect(studyRewards.passed).not.toHaveBeenCalled()
    })

    test('reports nothing to the rewards when the review is a no-op', async () => {
      state.value = 'summary'
      const { controller } = makeController()

      await controller.study.onCardReviewed('good')

      expect(studyRewards.passed).not.toHaveBeenCalled()
    })
  })

  // ── onCardReviewed no-op guards ──────────────────────────────────────────

  describe('onCardReviewed', () => {
    test('is a no-op when there is no active_card.value.id', async () => {
      active_card.value = { id: undefined, deck_id: 1 }
      const { controller } = makeController()

      await controller.study.onCardReviewed('good')

      expect(mockReviewCard).not.toHaveBeenCalled()
    })

    test('is a no-op when state is not "studying"', async () => {
      state.value = 'summary'
      const { controller } = makeController()

      await controller.study.onCardReviewed('good')

      expect(mockReviewCard).not.toHaveBeenCalled()
    })

    test('reviews the card when active_card has an id and state is "studying"', async () => {
      active_card.value = { id: 1, deck_id: 1 }
      state.value = 'studying'
      const { controller } = makeController()

      await controller.study.onCardReviewed('good')

      expect(mockReviewCard).toHaveBeenCalledWith('good')
    })

    test('awaits the flip animation, resolved to the next card own deck side, before reviewing', async () => {
      active_card.value = { id: 1, deck_id: 1 }
      state.value = 'studying'
      next_card.value = { id: 2, deck_id: 2 }
      const { controller } = makeController()

      await controller.study.onCardReviewed('good')

      // startingSideForCard is called with the next card (deck 2 -> 'back') —
      // the engine mock resolves deck 2 to 'back'.
      expect(mockStartingSideForCard).toHaveBeenCalledWith(next_card.value)
      expect(mockAwaitFlip).toHaveBeenCalledWith('back')
      expect(mockReviewCard).toHaveBeenCalledWith('good')
    })

    test('records no pass and reviews nothing while the engine is ending', async () => {
      is_ending.value = true
      const { controller } = makeController()

      await controller.study.onCardReviewed('good')

      expect(studyRewards.passed).not.toHaveBeenCalled()
      expect(mockReviewCard).not.toHaveBeenCalled()
    })

    test('records no pass and reviews nothing when the ending starts during the flip', async () => {
      next_card.value = { id: 2, deck_id: 1 }
      mockAwaitFlip.mockImplementationOnce(async () => {
        is_ending.value = true
      })
      const { controller } = makeController()

      await controller.study.onCardReviewed('good')

      expect(mockAwaitFlip).toHaveBeenCalledOnce()
      expect(studyRewards.passed).not.toHaveBeenCalled()
      expect(mockReviewCard).not.toHaveBeenCalled()
    })
  })

  // ── toggleRatings ──────────────────────────────────────────

  test('toggleRatings delegates to the session-prefs seam', () => {
    const { controller } = makeController()
    controller.prefs.toggleRatings()
    expect(mockToggleRatings).toHaveBeenCalledOnce()
  })

  test('resetToDefaults delegates to the session-prefs seam', () => {
    const { controller } = makeController()
    controller.prefs.resetToDefaults()
    expect(mockResetToDefaults).toHaveBeenCalledOnce()
  })

  test('position starts studying with no overlay', () => {
    const { controller } = makeController()

    expect(controller.navigator.position.value).toEqual({
      phase: 'study',
      stage: 'studying',
      overlay: null
    })
  })

  test('openSettings opens the settings overlay and back closes it', () => {
    const { controller } = makeController()

    controller.navigator.openSettings()
    expect(controller.navigator.position.value.overlay).toEqual({ kind: 'settings' })

    controller.navigator.back()
    expect(controller.navigator.position.value.overlay).toBeNull()
  })

  test('startEdit opens the editor on the active card and stopEdit closes it', () => {
    const { controller } = makeController()

    controller.navigator.startEdit()
    expect(controller.navigator.editing.value).toBe(true)

    controller.navigator.stopEdit()
    expect(controller.navigator.editing.value).toBe(false)
  })

  test('showStats and openCategory move through the summary', () => {
    state.value = 'summary'
    const { controller } = makeController()

    controller.navigator.showStats()
    controller.summary.onOpenCategory('stuck')

    expect(controller.navigator.open_category.value).toBe('stuck')
  })

  test('dismiss over the cover settings closes the session', () => {
    state.value = 'cover'
    const { controller, onClosed } = makeController()
    controller.navigator.openSettings()

    controller.navigator.dismiss()

    expect(onClosed).toHaveBeenCalledOnce()
  })

  // ── useSummarySelection wiring ───────────────────────────────

  function openSummaryCategory(controller, category) {
    state.value = 'summary'
    controller.navigator.showStats()
    controller.summary.onOpenCategory(category)
  }

  test('useSummarySelection receives the engine cards/results, the open category, thresholdFor, updateCard, and dropCard', () => {
    cards.value = [{ id: 1, deck_id: 1 }]
    results.value = [{ card_id: 1, passed: true }]
    const { controller } = makeController()

    const opts = capturedSummarySelectionOptions.current
    expect(opts.cards.value).toEqual(cards.value)
    expect(opts.results.value).toEqual(results.value)
    expect(opts.thresholdFor).toBe(capturedResolution.current.thresholdFor)

    openSummaryCategory(controller, 'stuck')
    expect(opts.category.value).toBe('stuck')
  })

  test('openCategory goes through the selection guard, which reaches the navigator', () => {
    state.value = 'summary'
    const { controller } = makeController()
    controller.navigator.showStats()

    controller.summary.onOpenCategory('stuck')

    expect(controller.navigator.open_category.value).toBe('stuck')
  })

  test('useSummarySelection closeCategory returns the navigator to the stats', () => {
    const { controller } = makeController()
    openSummaryCategory(controller, 'stuck')

    capturedSummarySelectionOptions.current.closeCategory()

    expect(controller.navigator.open_category.value).toBeNull()
    expect(controller.navigator.position.value.view).toEqual({ kind: 'stats' })
  })

  test('useSummarySelection enter/exitSelection drive the navigator selecting mode', () => {
    const { controller } = makeController()
    openSummaryCategory(controller, 'stuck')
    const opts = capturedSummarySelectionOptions.current

    opts.enterSelection()
    expect(controller.navigator.is_selecting.value).toBe(true)
    expect(opts.is_selecting.value).toBe(true)

    opts.exitSelection()
    expect(controller.navigator.is_selecting.value).toBe(false)
  })

  test('starting and stopping a summary card edit keeps the open category and feeds its id to the selection', () => {
    const { controller } = makeController()
    openSummaryCategory(controller, 'stuck')
    const opts = capturedSummarySelectionOptions.current

    controller.navigator.startSummaryEdit(1)
    expect(controller.navigator.open_category.value).toBe('stuck')
    expect(opts.editing_card_id.value).toBe(1)

    controller.navigator.stopEdit()
    expect(controller.navigator.open_category.value).toBe('stuck')
    expect(opts.editing_card_id.value).toBeNull()
  })

  test('exposes rating_times from useRatingTimes verbatim', () => {
    mockRatingTimes.value = { bare: { 1: '1d' }, label: { 1: 'Study again in 1 day' } }
    const { controller } = makeController()
    expect(controller.study.rating_times.value).toEqual(mockRatingTimes.value)
  })

  // ── can_edit ─────────────────────────────────────────────────────────────

  test('can_edit is true while studying with no overlay', () => {
    const { controller } = makeController()
    expect(controller.navigator.can_edit.value).toBe(true)
  })

  test('can_edit is false on the cover', () => {
    state.value = 'cover'
    const { controller } = makeController()
    expect(controller.navigator.can_edit.value).toBe(false)
  })

  test('can_edit is false while editing', () => {
    const { controller } = makeController()
    controller.navigator.startEdit()
    expect(controller.navigator.can_edit.value).toBe(false)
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

  test('the engine reads the session id from the persisted restore', () => {
    makeController()

    capturedSessionCardsOptions.current.restore(['raw-card'], {
      session_id: '33333333-0000-4000-8000-000000000000',
      card_ids: [1],
      results: [],
      completed: false
    })

    expect(capturedEngineDeps.current.sessionId()).toBe('33333333-0000-4000-8000-000000000000')
  })

  test('the engine onChange hook persists the session', async () => {
    cards.value = [{ id: 1 }]
    makeController({ deck_ids: [7] })

    capturedEngineDeps.current.onChange()
    await nextTick()

    expect(JSON.parse(sessionStorage.getItem('study-session')).card_ids).toEqual([1])
  })

  // ── active card handle: fling/el seam ───────────────────────────────────────

  describe('active card handle', () => {
    test('flingActiveCard reaches the registered card handle with the given grade', () => {
      const { controller } = makeController()
      const handle = { fling: vi.fn(), el: vi.fn() }
      controller.study.registerActiveCard(handle)

      controller.study.flingActiveCard('good')

      expect(handle.fling).toHaveBeenCalledWith('good')
    })

    test('flingActiveCard is a no-op when no card is registered', () => {
      const { controller } = makeController()

      expect(() => controller.study.flingActiveCard('good')).not.toThrow()
    })

    test('activeCardEl reads the registered handle’s el()', () => {
      const { controller } = makeController()
      const el = document.createElement('div')
      controller.study.registerActiveCard({ fling: vi.fn(), el: () => el })

      expect(controller.study.activeCardEl()).toBe(el)
    })

    test('activeCardEl is undefined when no card is registered', () => {
      const { controller } = makeController()

      expect(controller.study.activeCardEl()).toBeUndefined()
    })

    // A stale card unregistering must not clear the newer card's live handle.
    test('unregistering a stale handle after a newer one registered leaves the newer handle intact', () => {
      const { controller } = makeController()
      const old_handle = { fling: vi.fn(), el: vi.fn() }
      const new_handle = { fling: vi.fn(), el: vi.fn() }

      controller.study.registerActiveCard(old_handle)
      controller.study.registerActiveCard(new_handle)
      controller.study.unregisterActiveCard(old_handle)

      controller.study.flingActiveCard('good')
      expect(new_handle.fling).toHaveBeenCalledWith('good')
      expect(old_handle.fling).not.toHaveBeenCalled()
    })

    test('unregistering the current handle clears it', () => {
      const { controller } = makeController()
      const handle = { fling: vi.fn(), el: vi.fn() }
      controller.study.registerActiveCard(handle)

      controller.study.unregisterActiveCard(handle)

      expect(() => controller.study.flingActiveCard('good')).not.toThrow()
      expect(handle.fling).not.toHaveBeenCalled()
    })
  })

  describe('flipEditingCard', () => {
    function openSummaryEditor(controller) {
      state.value = 'summary'
      controller.navigator.showStats()
      controller.summary.onOpenCategory('stuck')
      controller.navigator.startSummaryEdit(1)
    }

    test('flips the active card while no summary card editor is open', () => {
      const { controller } = makeController()

      controller.flipEditingCard()

      expect(mockFlipCurrentCard).toHaveBeenCalledOnce()
      expect(controller.summary.flipEditor).not.toHaveBeenCalled()
    })

    test('flips the summary editor while a summary card editor is open', () => {
      const { controller } = makeController()
      openSummaryEditor(controller)

      controller.flipEditingCard()

      expect(controller.summary.flipEditor).toHaveBeenCalledOnce()
      expect(mockFlipCurrentCard).not.toHaveBeenCalled()
    })
  })
})
