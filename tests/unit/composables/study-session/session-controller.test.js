import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { createApp, h, nextTick, ref } from 'vue'
import { Rating, createEmptyCard } from 'ts-fsrs'
import { provideStudySessionController } from '@/views/study-session/composables/session-controller'
import { useInjectedSessionNavigator } from '@/views/study-session/composables/session-navigator'
import { useInjectedSessionStudy } from '@/views/study-session/composables/session-study'
import { start, stop } from '@/views/study-session/session-record'

// ── Hoisted fakes for every sub-composable the controller orchestrates ────────
// session-controller.ts is a pure composition root: it wires the deck
// resolution, the deck-blind engine, card edit/preview/actions, review
// flushing, and the prefs seam, then provides the whole bundle. Every
// sub-composable already has its own dedicated unit test, so here they're
// faked out entirely — this suite exercises only the orchestration contract.

const {
  record,
  state,
  is_ending,
  results,
  reviewed_count,
  is_cover,
  active_id,
  active_card,
  next_card,
  cards
} = await vi.hoisted(async () => {
  const { ref } = await import('vue')
  return {
    record: ref(null),
    state: ref('studying'),
    is_ending: ref(false),
    results: ref([]),
    reviewed_count: ref(0),
    is_cover: ref(false),
    active_id: ref(null),
    active_card: ref({ id: 1, deck_id: 1 }),
    next_card: ref(undefined),
    cards: ref([])
  }
})

const {
  mockDispatch,
  mockCommit,
  mockAwaitFlip,
  mockFlip,
  mockResetSides,
  mockStartingSideForCard,
  mockScheduleGrade,
  mockEmitSfx
} = vi.hoisted(() => ({
  mockDispatch: vi.fn(),
  mockCommit: vi.fn(),
  mockAwaitFlip: vi.fn().mockResolvedValue(undefined),
  mockFlip: vi.fn(),
  mockResetSides: vi.fn(),
  mockStartingSideForCard: vi.fn((card) => (card?.deck_id === 2 ? 'back' : 'front')),
  mockScheduleGrade: vi.fn(() => ({ result: {}, review: {}, log: {} })),
  mockEmitSfx: vi.fn()
}))

const { capturedStoreDeps, capturedEffectsDeps, capturedSidesDeps, mockEffectsRun } = vi.hoisted(
  () => ({
    capturedStoreDeps: { current: null },
    capturedEffectsDeps: { current: null },
    capturedSidesDeps: { current: null },
    mockEffectsRun: vi.fn()
  })
)

const { current_card_side } = await vi.hoisted(async () => {
  const { ref } = await import('vue')
  return { current_card_side: ref('front') }
})

const { SCHEDULERS } = await vi.hoisted(async () => {
  const { FSRS, generatorParameters } = await import('ts-fsrs')
  return {
    SCHEDULERS: {
      1: new FSRS(generatorParameters({ request_retention: 0.7, enable_fuzz: false })),
      2: new FSRS(
        generatorParameters({ request_retention: 0.97, learning_steps: ['1d'], enable_fuzz: false })
      )
    }
  }
})

vi.mock('@/views/study-session/composables/session-record-store', () => ({
  useSessionRecordStore: (deps) => {
    capturedStoreDeps.current = deps
    return {
      record,
      state,
      is_ending,
      is_cover,
      active_id,
      cards,
      active_card,
      next_card,
      results,
      reviewed_count,
      current_index: ref(0),
      commit: mockCommit,
      dispatch: mockDispatch
    }
  }
}))

vi.mock('@/views/study-session/composables/session-effects', () => ({
  useSessionEffects: (deps) => {
    capturedEffectsDeps.current = deps
    return { run: mockEffectsRun }
  }
}))

vi.mock('@/views/study-session/composables/card-sides', () => ({
  useCardSides: (deps) => {
    capturedSidesDeps.current = deps
    return {
      current_card_side,
      is_starting_side: ref(true),
      startingSideForCard: mockStartingSideForCard,
      flip: mockFlip,
      reset: mockResetSides
    }
  }
}))

vi.mock('@/views/study-session/session-grading', async (importOriginal) => ({
  ...(await importOriginal()),
  scheduleGrade: mockScheduleGrade
}))

vi.mock('@/sfx/bus', () => ({
  emitSfx: mockEmitSfx,
  emitHoverSfx: vi.fn()
}))

const { capturedResolution } = vi.hoisted(() => ({ capturedResolution: { current: null } }))

vi.mock('@/views/study-session/deck-resolution', () => ({
  buildDeckResolution: (decksGetter, orderingGetter) => {
    const resolution = {
      appearanceFor: vi.fn(() => ({})),
      schedulerFor: vi.fn((deck_id) => SCHEDULERS[deck_id] ?? SCHEDULERS[1]),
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

const { mockRatingTimes, capturedPreview } = await vi.hoisted(async () => {
  const { ref } = await import('vue')
  return { mockRatingTimes: ref({ bare: {}, label: {} }), capturedPreview: { current: null } }
})

vi.mock('@/views/study-session/composables/rating-times', () => ({
  useRatingTimes: (preview) => {
    capturedPreview.current = preview
    return mockRatingTimes
  }
}))

const studyRewards = await vi.hoisted(async () => {
  const { ref } = await import('vue')
  return {
    award: vi.fn(),
    earnings: ref(null),
    options: { current: null }
  }
})

vi.mock('@/views/study-session/composables/use-study-rewards', () => ({
  useStudyRewards: (options) => {
    studyRewards.options.current = options
    return {
      award: studyRewards.award,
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
    record.value = null
    state.value = 'studying'
    is_ending.value = false
    results.value = []
    reviewed_count.value = 0
    is_cover.value = false
    active_id.value = null
    active_card.value = { id: 1, deck_id: 1 }
    next_card.value = undefined
    cards.value = []
    current_card_side.value = 'front'
    mockAwaitFlip.mockClear()
    mockFlip.mockClear()
    mockResetSides.mockClear()
    mockScheduleGrade.mockClear()
    mockEmitSfx.mockClear()
    mockEffectsRun.mockClear()
    mockDispatch.mockReset()
    mockDispatch.mockImplementation((step) => {
      if (step === stop) state.value = 'summary'
    })
    mockCommit.mockReset()
    mockCommit.mockImplementation((transition) => {
      record.value = transition.record
    })
    mockStartingSideForCard.mockClear()
    studyRewards.award.mockClear()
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
    capturedStoreDeps.current = null
    capturedEffectsDeps.current = null
    capturedSidesDeps.current = null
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
      expect(mockDispatch).not.toHaveBeenCalledWith(stop)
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
      expect(mockDispatch).toHaveBeenCalledExactlyOnceWith(stop)
    })

    test('calls onClosed from the summary payout', () => {
      state.value = 'summary'
      reviewed_count.value = 3
      const { controller, onClosed } = makeController()

      controller.navigator.back()

      expect(onClosed).toHaveBeenCalledOnce()
      expect(mockDispatch).not.toHaveBeenCalledWith(stop)
    })
  })

  describe('study rewards', () => {
    test('session_earnings is the study rewards earnings', async () => {
      const { controller } = makeController()

      expect(controller.session_earnings.value).toBeNull()

      studyRewards.earnings.value = { base: 2, bonus: 1, balance: 10 }
      await nextTick()

      expect(controller.session_earnings.value).toEqual({ base: 2, bonus: 1, balance: 10 })
    })

    test('reads the session record live', () => {
      makeController()

      record.value = { session_id: 'sess-live' }

      expect(studyRewards.options.current.record()).toBe(record.value)
    })

    test("hands the effects runner the study rewards' award", () => {
      makeController()

      expect(capturedEffectsDeps.current.award).toBe(studyRewards.award)
    })
  })

  // ── onCardReviewed no-op guards ──────────────────────────────────────────

  describe('onCardReviewed', () => {
    test('is a no-op when there is no active_card.value.id', async () => {
      active_card.value = { id: undefined, deck_id: 1 }
      const { controller } = makeController()

      await controller.study.onCardReviewed('good')

      expect(mockScheduleGrade).not.toHaveBeenCalled()
    })

    test('is a no-op when state is not "studying"', async () => {
      state.value = 'summary'
      const { controller } = makeController()

      await controller.study.onCardReviewed('good')

      expect(mockScheduleGrade).not.toHaveBeenCalled()
    })

    test('reviews the card when active_card has an id and state is "studying"', async () => {
      active_card.value = { id: 1, deck_id: 1 }
      state.value = 'studying'
      const { controller } = makeController()

      await controller.study.onCardReviewed('good')

      expect(mockScheduleGrade).toHaveBeenCalledWith(
        active_card.value,
        SCHEDULERS[1],
        'good',
        expect.any(Date)
      )
      expect(mockDispatch).toHaveBeenCalledOnce()
    })

    test("schedules against the active card's own deck", async () => {
      active_card.value = { id: 1, deck_id: 2 }
      const { controller } = makeController()

      await controller.study.onCardReviewed('good')

      expect(capturedResolution.current.schedulerFor).toHaveBeenCalledWith(2)
      expect(mockScheduleGrade.mock.calls[0][1]).toBe(SCHEDULERS[2])
    })

    test('awaits the flip animation, resolved to the next card own deck side, before reviewing', async () => {
      active_card.value = { id: 1, deck_id: 1 }
      state.value = 'studying'
      next_card.value = { id: 2, deck_id: 2 }
      const { controller } = makeController()

      await controller.study.onCardReviewed('good')

      expect(mockStartingSideForCard).toHaveBeenCalledWith(next_card.value)
      expect(mockAwaitFlip).toHaveBeenCalledWith('back')
      expect(mockScheduleGrade).toHaveBeenCalledOnce()
    })

    test('reviews nothing while the session is ending', async () => {
      is_ending.value = true
      const { controller } = makeController()

      await controller.study.onCardReviewed('good')

      expect(mockScheduleGrade).not.toHaveBeenCalled()
    })

    test('reviews nothing when the ending starts during the flip', async () => {
      next_card.value = { id: 2, deck_id: 1 }
      mockAwaitFlip.mockImplementationOnce(async () => {
        is_ending.value = true
      })
      const { controller } = makeController()

      await controller.study.onCardReviewed('good')

      expect(mockAwaitFlip).toHaveBeenCalledOnce()
      expect(mockScheduleGrade).not.toHaveBeenCalled()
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

  test("card sides resolve each card's starting side through the deck resolution", () => {
    makeController()

    expect(capturedSidesDeps.current.startingSideFor).toBe(
      capturedResolution.current.startingSideFor
    )
  })

  test('a seed orders the cards through the deck resolution and commits the seeded record', () => {
    makeController()
    const raw = [{ id: 1, deck_id: 1 }]

    capturedSessionCardsOptions.current.seed(raw)

    expect(capturedResolution.current.orderCards).toHaveBeenCalledWith(raw)
    expect(mockCommit).toHaveBeenCalledOnce()
    expect(record.value.queue).toEqual([1])
  })

  test('buildDeckResolution receives the multi_deck_ordering pref as its ordering getter', () => {
    mockMultiDeckOrdering.value = 'even_spread'
    makeController()

    expect(capturedResolution.current._orderingGetter()).toBe('even_spread')
  })

  test('a restore commits the record rebuilt from the persisted snapshot', () => {
    makeController()
    const persisted = {
      session_id: '33333333-0000-4000-8000-000000000000',
      deck_ids: [1, 2],
      card_ids: [1],
      results: [],
      completed: false
    }

    capturedSessionCardsOptions.current.restore([{ id: 1, deck_id: 1 }], persisted)

    expect(mockCommit).toHaveBeenCalledOnce()
    expect(record.value).toMatchObject({ session_id: persisted.session_id, queue: [1] })
  })

  test('the record store onChange hook persists the session', async () => {
    record.value = {
      session_id: 's',
      deck_ids: [7],
      queue: [1],
      phase: 'studying',
      entries: []
    }
    makeController({ deck_ids: [7] })

    capturedStoreDeps.current.onChange()
    await nextTick()

    expect(JSON.parse(sessionStorage.getItem('study-session')).card_ids).toEqual([1])
  })

  test('the record store runs its effects through the effects runner, which dispatches back', () => {
    makeController()
    const effects = [{ kind: 'flush' }]

    capturedStoreDeps.current.run(effects)

    expect(mockEffectsRun).toHaveBeenCalledWith(effects)
    expect(capturedEffectsDeps.current.dispatch).toBe(mockDispatch)
  })

  describe('startSession', () => {
    test('plays the intro, resets the sides, and starts the record', () => {
      const { controller } = makeController()

      controller.study.startSession()

      expect(mockEmitSfx).toHaveBeenCalledWith('session.intro')
      expect(mockResetSides).toHaveBeenCalledOnce()
      expect(mockDispatch).toHaveBeenCalledWith(start)
    })

    test('silent skips the intro', () => {
      const { controller } = makeController()

      controller.study.startSession({ silent: true })

      expect(mockEmitSfx).not.toHaveBeenCalledWith('session.intro')
      expect(mockDispatch).toHaveBeenCalledWith(start)
    })
  })

  describe('display_side', () => {
    test('shows the current side while studying', () => {
      current_card_side.value = 'back'
      const { controller } = makeController()

      expect(controller.study.display_side.value).toBe('back')
    })

    test.each(['cover', 'summary', 'loading'])('shows the cover in %s', (lifecycle) => {
      state.value = lifecycle
      const { controller } = makeController()

      expect(controller.study.display_side.value).toBe('cover')
    })
  })

  describe('flipCurrentCard', () => {
    test('flips the active card', () => {
      const { controller } = makeController()

      controller.study.flipCurrentCard()

      expect(mockFlip).toHaveBeenCalledOnce()
    })

    test('does nothing while the session is ending', () => {
      is_ending.value = true
      const { controller } = makeController()

      controller.study.flipCurrentCard()

      expect(mockFlip).not.toHaveBeenCalled()
    })
  })

  describe('rating preview', () => {
    test("previews the active card against its own deck's scheduler", () => {
      makeController()
      capturedSessionCardsOptions.current.seed([{ id: 301, deck_id: 2, review: null }])
      active_id.value = 301

      const preview = capturedPreview.current()
      const now = new Date()
      const expected = SCHEDULERS[2].repeat(createEmptyCard(now), now)

      expect(preview[Rating.Good].card.scheduled_days).toBe(
        expected[Rating.Good].card.scheduled_days
      )
    })

    test('is undefined when there is no active card', () => {
      makeController()

      expect(capturedPreview.current()).toBeUndefined()
    })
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

      expect(mockFlip).toHaveBeenCalledOnce()
      expect(controller.summary.flipEditor).not.toHaveBeenCalled()
    })

    test('flips the summary editor while a summary card editor is open', () => {
      const { controller } = makeController()
      openSummaryEditor(controller)

      controller.flipEditingCard()

      expect(controller.summary.flipEditor).toHaveBeenCalledOnce()
      expect(mockFlip).not.toHaveBeenCalled()
    })
  })
})
