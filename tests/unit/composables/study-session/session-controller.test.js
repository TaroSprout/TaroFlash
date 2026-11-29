import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { createApp, h, nextTick, ref } from 'vue'
import { provideStudySessionController } from '@/views/study-session/composables/session-controller'
import { useInjectedSessionNavigator } from '@/views/study-session/composables/session-navigator'
import { useInjectedSessionStudy } from '@/views/study-session/composables/session-study'
import { useInjectedCardStage } from '@/views/study-session/composables/card-stage'
import { stop } from '@/views/study-session/session-record'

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

const { mockDispatch, mockCommit, mockAwaitFlip } = vi.hoisted(() => ({
  mockDispatch: vi.fn(),
  mockCommit: vi.fn(),
  mockAwaitFlip: vi.fn().mockResolvedValue(undefined)
}))

const { capturedStoreDeps, capturedEffectsDeps, mockEffectsRun } = vi.hoisted(() => ({
  capturedStoreDeps: { current: null },
  capturedEffectsDeps: { current: null },
  mockEffectsRun: vi.fn()
}))

const activeStudy = await vi.hoisted(async () => {
  const { ref } = await import('vue')
  return {
    deps: { current: null },
    display_side: ref('front'),
    rating_times: ref({ bare: {}, label: {} }),
    canReview: vi.fn(() => true),
    gradeActiveCard: vi.fn(),
    startingSideForCard: vi.fn(() => 'back'),
    startSession: vi.fn(),
    flipCurrentCard: vi.fn()
  }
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

vi.mock('@/views/study-session/composables/active-card-study', () => ({
  useActiveCardStudy: (deps) => {
    activeStudy.deps.current = deps
    return {
      display_side: activeStudy.display_side,
      rating_times: activeStudy.rating_times,
      canReview: activeStudy.canReview,
      gradeActiveCard: activeStudy.gradeActiveCard,
      startingSideForCard: activeStudy.startingSideForCard,
      startSession: activeStudy.startSession,
      flipCurrentCard: activeStudy.flipCurrentCard
    }
  }
}))

vi.mock('@/sfx/bus', () => ({
  emitSfx: vi.fn(),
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

const { capturedPreviewOptions } = vi.hoisted(() => ({
  capturedPreviewOptions: { current: null }
}))

vi.mock('@/views/study-session/composables/card-preview', () => ({
  useCardPreview: (options) => {
    capturedPreviewOptions.current = options
    return { preview_style: ref({}), onDragProgress: vi.fn() }
  }
}))

vi.mock('@/views/study-session/composables/card-handoff', () => ({
  useCardHandoff: () => ({
    next_card_side: ref('front'),
    preview_card: ref(undefined),
    handoff: ref(false),
    onNextCardFlipped: vi.fn(),
    settleFlip: vi.fn(),
    startHandoff: vi.fn(),
    endHandoff: vi.fn(),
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

const studyRewards = await vi.hoisted(async () => {
  const { ref } = await import('vue')
  return {
    award: vi.fn(),
    earnings: ref(null),
    isRewarding: vi.fn(() => true),
    options: { current: null }
  }
})

vi.mock('@/views/study-session/composables/use-study-rewards', () => ({
  useStudyRewards: (options) => {
    studyRewards.options.current = options
    return {
      award: studyRewards.award,
      earnings: studyRewards.earnings,
      isRewarding: studyRewards.isRewarding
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
      injected = {
        navigator: useInjectedSessionNavigator(),
        study: useInjectedSessionStudy(),
        stage: useInjectedCardStage()
      }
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
    activeStudy.deps.current = null
    activeStudy.canReview.mockClear()
    activeStudy.gradeActiveCard.mockReset()
    activeStudy.startingSideForCard.mockClear()
    mockAwaitFlip.mockClear()
    activeStudy.startSession.mockClear()
    activeStudy.flipCurrentCard.mockClear()
    mockEffectsRun.mockClear()
    mockDispatch.mockReset()
    mockDispatch.mockImplementation((step) => {
      if (step === stop) state.value = 'summary'
    })
    mockCommit.mockReset()
    mockCommit.mockImplementation((transition) => {
      record.value = transition.record
    })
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
    capturedStoreDeps.current = null
    capturedEffectsDeps.current = null
    sessionStorage.clear()
  })

  afterEach(() => {
    while (mounted_apps.length > 0) mounted_apps.pop().unmount()
  })

  // ── provide/inject wiring ────────────────────────────────────────────────

  test('the navigator, study, and card stage contexts inject the instances provideStudySessionController set up', () => {
    const { controller, injected, app } = makeController()
    expect(injected.navigator).toBe(controller.navigator)
    expect(injected.study).toBe(controller.study)
    expect(injected.stage).toBe(controller.stage)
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
    ['useInjectedSessionStudy', useInjectedSessionStudy, 'No SessionStudy provided'],
    ['useInjectedCardStage', useInjectedCardStage, 'No CardStage provided']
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

      const earnings = {
        awards: { 'study.pass_clip': 2, 'study.close_call': 1, 'study.hot_streak': 0 },
        balance: 10,
        settled: true
      }
      studyRewards.earnings.value = earnings
      await nextTick()

      expect(controller.session_earnings.value).toEqual(earnings)
    })

    test('payout_tally counts the correct, total, and new results', () => {
      const { controller } = makeController()

      results.value = [
        { card_id: 1, passed: true, is_new: true, lapses: 0 },
        { card_id: 2, passed: true, is_new: false, lapses: 0 },
        { card_id: 3, passed: false, is_new: false, lapses: 0 }
      ]

      expect(controller.payout_tally.value).toEqual({ correct: 2, total: 3, new_count: 1 })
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

  describe('award announcements', () => {
    const earned = { kind: 'award-close-call', ordinal: 1, recover: false }

    test('an earned award becomes the current announcement', () => {
      const { injected } = makeController()

      capturedEffectsDeps.current.announce(earned)

      expect(injected.stage.announcement.value).toMatchObject({ reward: 'study.close_call' })
    })

    test('a restored award is never announced', () => {
      const { injected } = makeController()

      capturedEffectsDeps.current.announce({ ...earned, recover: true })

      expect(injected.stage.announcement.value).toBeNull()
    })

    test('announces nothing while session rewards are off', () => {
      studyRewards.isRewarding.mockReturnValueOnce(false)
      const { injected } = makeController()

      capturedEffectsDeps.current.announce(earned)

      expect(injected.stage.announcement.value).toBeNull()
    })

    test('onAnnouncementDone settles the current announcement', () => {
      const { injected } = makeController()
      capturedEffectsDeps.current.announce(earned)

      injected.stage.onAnnouncementDone()

      expect(injected.stage.announcement.value).toBeNull()
    })

    test('the card stage holds the incoming flip until the announcements drain', async () => {
      next_card.value = { id: 2, deck_id: 2 }
      activeStudy.gradeActiveCard.mockImplementation(() => {
        active_card.value = next_card.value
      })
      const { injected } = makeController()
      capturedEffectsDeps.current.announce(earned)

      const reviewing = injected.stage.onCardReviewed('good')
      await Promise.resolve()

      expect(activeStudy.gradeActiveCard).toHaveBeenCalledWith('good')
      expect(mockAwaitFlip).not.toHaveBeenCalled()

      injected.stage.onAnnouncementDone()
      await reviewing

      expect(mockAwaitFlip).toHaveBeenCalledWith('back')
    })

    test('the preview is covered by the current announcement', () => {
      makeController()

      expect(capturedPreviewOptions.current.covered_by()).toBeUndefined()

      capturedEffectsDeps.current.announce(earned)

      expect(capturedPreviewOptions.current.covered_by()).toBe('close-call-1')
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

  test('exposes the active card study on the study context', () => {
    const { controller } = makeController()

    expect(controller.study.display_side).toBe(activeStudy.display_side)
    expect(controller.study.rating_times).toBe(activeStudy.rating_times)
    expect(controller.study.startSession).toBe(activeStudy.startSession)
    expect(controller.study.flipCurrentCard).toBe(activeStudy.flipCurrentCard)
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

  test('the active card study runs on the record store, the deck resolution, and the card content', () => {
    makeController()
    const deps = activeStudy.deps.current

    expect(deps.store.dispatch).toBe(mockDispatch)
    expect(deps.resolution).toBe(capturedResolution.current)
    expect(deps.content()).toBeInstanceOf(Map)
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
      version: 2,
      session_id: '33333333-0000-4000-8000-000000000000',
      deck_ids: [1, 2],
      queue: [1],
      entries: [],
      sides: {},
      closed: false,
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

    expect(JSON.parse(sessionStorage.getItem('study-session')).queue).toEqual([1])
  })

  test('the record store runs its effects through the effects runner, which dispatches back', () => {
    makeController()
    const effects = [{ kind: 'flush' }]

    capturedStoreDeps.current.run(effects)

    expect(mockEffectsRun).toHaveBeenCalledWith(effects)
    expect(capturedEffectsDeps.current.dispatch).toBe(mockDispatch)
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

      expect(activeStudy.flipCurrentCard).toHaveBeenCalledOnce()
      expect(controller.summary.flipEditor).not.toHaveBeenCalled()
    })

    test('flips the summary editor while a summary card editor is open', () => {
      const { controller } = makeController()
      openSummaryEditor(controller)

      controller.flipEditingCard()

      expect(controller.summary.flipEditor).toHaveBeenCalledOnce()
      expect(activeStudy.flipCurrentCard).not.toHaveBeenCalled()
    })
  })
})
