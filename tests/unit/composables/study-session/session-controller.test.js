import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { createApp, h, nextTick, ref } from 'vue'
import { provideStudySessionController } from '@/views/study-session/composables/session-controller'
import { useStudySessionContext } from '@/views/study-session/composables/study-session-context'

// ── Hoisted fakes for every sub-composable the controller orchestrates ────────
// session-controller.ts is a pure composition root: it wires the deck
// resolution, the deck-blind engine, card edit/preview/actions, review
// flushing, and the prefs seam, then provides the whole bundle. Every
// sub-composable already has its own dedicated unit test, so here they're
// faked out entirely — this suite exercises only the orchestration contract.

const { state, results, active_card, mockSession } = await vi.hoisted(async () => {
  const { ref, shallowRef } = await import('vue')
  return {
    state: ref('studying'),
    results: ref([]),
    active_card: ref({ id: 1, deck_id: 1 }),
    mockSession: shallowRef(null)
  }
})

const { mockDispatch } = vi.hoisted(() => ({
  mockDispatch: vi.fn()
}))

const { mockSaving } = await vi.hoisted(async () => {
  const { ref } = await import('vue')
  return { mockSaving: ref(false) }
})

const { capturedConnect, capturedPortsDeps, mockPorts, engineListeners } = vi.hoisted(() => ({
  capturedConnect: { current: null },
  capturedPortsDeps: { current: null },
  mockPorts: { storage: {}, clock: { now: () => new Date('2026-03-01T12:00:00Z') } },
  engineListeners: new Set()
}))

function sessionFor(lifecycle, card) {
  if (lifecycle === 'loading') return { status: 'loading', deck_ids: [], attempt: 1, decks: [] }

  const queue = card ? [card.id] : []
  const entries = results.value.map((result) => ({
    card_id: result.card_id,
    result,
    review: {},
    prior: {},
    save: 'saved'
  }))
  const answers = entries.map(({ card_id, result }) => ({ card_id, passed: result.passed }))
  const record = { session_id: 's1', deck_ids: [1], queue, phase: lifecycle, entries, answers }
  const session_cards = new Map(card ? [[card.id, card]] : [])

  return { status: 'live', record, cards: session_cards, decks: [], saving: mockSaving.value }
}

function currentSession() {
  return sessionFor(state.value, active_card.value)
}

function setLifecycle(next) {
  state.value = next
  const session = currentSession()
  mockSession.value = session

  for (const listener of engineListeners) listener(session, [])
}

function emitEffects(effects) {
  const session = currentSession()

  for (const listener of engineListeners) listener(session, effects)
}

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

vi.mock('@/views/study-session/composables/use-study-session', () => ({
  useStudySession: () => ({
    session: mockSession,
    connect: (deck_ids, ports) => {
      capturedConnect.current = { deck_ids, ports }
      mockSession.value = currentSession()
      return {
        getState: currentSession,
        subscribe: (listener) => {
          engineListeners.add(listener)
          return () => engineListeners.delete(listener)
        },
        dispatch: mockDispatch
      }
    }
  }),
  useSessionPorts: (deps) => {
    capturedPortsDeps.current = deps
    return mockPorts
  }
}))

vi.mock('@/views/study-session/composables/rating-times', () => ({
  useRatingTimes: () => ({ value: { bare: {}, label: {} } })
}))

vi.mock('@/sfx/bus', () => ({
  emitSfx: vi.fn(),
  emitHoverSfx: vi.fn()
}))

const { capturedResolution } = vi.hoisted(() => ({ capturedResolution: { current: null } }))

vi.mock('@/views/study-session/deck-resolution', () => ({
  buildDeckResolution: (decksGetter) => {
    const resolution = {
      appearanceFor: vi.fn(() => ({})),
      schedulerFor: vi.fn((deck_id) => SCHEDULERS[deck_id] ?? SCHEDULERS[1]),
      startingSideFor: vi.fn((deck_id) => (deck_id === 2 ? 'back' : 'front')),
      thresholdFor: vi.fn(() => 8),
      covers: { value: [] },
      _decksGetter: decksGetter
    }
    capturedResolution.current = resolution
    return resolution
  }
}))

vi.mock('@/views/study-session/composables/card-preview', () => ({
  useCardPreview: (options) => {
    capturedPreviewOptions.current = options
    return { preview_style: ref({}), onDragProgress: vi.fn() }
  }
}))

const { mockWrites, capturedIntend } = vi.hoisted(() => ({
  mockWrites: { current: null },
  capturedIntend: { current: null }
}))

vi.mock('@/views/study-session/composables/session-card-writes', () => {
  return {
    faceValues: (side, text) => ({ [`${side}_text`]: text }),
    useSessionCardWrites: (intend) => {
      capturedIntend.current = intend
      mockWrites.current = {
        save: vi.fn().mockResolvedValue(undefined),
        remove: vi.fn().mockResolvedValue([]),
        move: vi.fn().mockResolvedValue([])
      }
      return mockWrites.current
    }
  }
})

const { capturedSummarySelectionOptions, capturedSummarySelection } = vi.hoisted(() => ({
  capturedSummarySelectionOptions: { current: null },
  capturedSummarySelection: { current: null }
}))

vi.mock('@/views/study-session/composables/summary-selection', () => ({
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
      injected = useStudySessionContext()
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

  return { controller, context: controller.context, injected, onClosed, app }
}

function intend(context, intent) {
  context.dispatch({ type: 'intent', intent })
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('session-controller', () => {
  beforeEach(() => {
    state.value = 'studying'
    results.value = []
    mockSaving.value = false
    active_card.value = { id: 1, deck_id: 1 }
    mockSession.value = null
    mockDispatch.mockReset()
    mockDispatch.mockImplementation((input) => {
      if (input.type === 'exit') capturedPortsDeps.current.exit()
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
    capturedConnect.current = null
    capturedPortsDeps.current = null
    sessionStorage.clear()
  })

  afterEach(() => {
    while (mounted_apps.length > 0) mounted_apps.pop().unmount()
  })

  // ── provide/inject wiring ────────────────────────────────────────────────

  test('the study-session context injects the one provideStudySessionController set up', () => {
    const { controller, injected } = makeController()

    expect(injected).toBe(controller.context)
  })

  test('provides the prefs as their own context', () => {
    const { controller } = makeController()

    expect(mockProvideSessionPrefs).toHaveBeenCalledWith(controller.prefs)
  })

  test('the selection slot carries the summary selection', () => {
    const { context } = makeController()

    expect(context.selection.selection).toBe(capturedSummarySelection.current.selection)
    expect(context.writes.summary.onDeleteCard).toBe(capturedSummarySelection.current.onDeleteCard)
  })

  test('useStudySessionContext throws when nothing was provided above it', () => {
    const Orphan = {
      setup() {
        useStudySessionContext()
        return () => null
      }
    }
    const app = createApp({ render: () => h(Orphan) })

    expect(() => app.mount(document.createElement('div'))).toThrow(
      'No StudySessionContext provided'
    )
  })

  describe('back while studying', () => {
    test.each(['cover', 'studying', 'summary'])(
      'hands the leave to the engine from %s',
      (stage) => {
        state.value = stage
        const { context, onClosed } = makeController()

        intend(context, { kind: 'back' })

        expect(mockDispatch).toHaveBeenCalledExactlyOnceWith({ type: 'leave' })
        expect(onClosed).not.toHaveBeenCalled()
      }
    )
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
      results.value = [
        { card_id: 1, passed: true, is_new: true, lapses: 0 },
        { card_id: 2, passed: true, is_new: false, lapses: 0 },
        { card_id: 3, passed: false, is_new: false, lapses: 0 }
      ]
      const { controller } = makeController()

      expect(controller.payout_tally.value).toEqual({ correct: 2, total: 3, new_count: 1 })
    })

    test('reads the held awards from the presenter view live', () => {
      state.value = 'loading'
      makeController()

      expect(studyRewards.options.current.held_awards()).toBeNull()

      setLifecycle('summary')

      expect(studyRewards.options.current.held_awards()).toEqual({
        pass_clips: [],
        close_calls: 0,
        hot_streak: false
      })
    })

    test("the rewards port hands an earned award to the study rewards' award", () => {
      const earned = { kind: 'award-hot-streak', recover: false }
      makeController()

      capturedPortsDeps.current.award(earned)

      expect(studyRewards.award).toHaveBeenCalledExactlyOnceWith(earned)
    })
  })

  describe('award announcements', () => {
    const earned = { kind: 'award-close-call', ordinal: 1, recover: false }

    test('an earned award becomes the current announcement', () => {
      const { context } = makeController()

      emitEffects([earned])

      expect(context.view.announcement.value).toMatchObject({ reward: 'study.close_call' })
    })

    test('a restored award is never announced', () => {
      const { context } = makeController()

      emitEffects([{ ...earned, recover: true }])

      expect(context.view.announcement.value).toBeNull()
    })

    test('announces nothing while session rewards are off', () => {
      studyRewards.isRewarding.mockReturnValueOnce(false)
      const { context } = makeController()

      emitEffects([earned])

      expect(context.view.announcement.value).toBeNull()
    })

    test('the rewards port no longer feeds the announcement', () => {
      const { context } = makeController()

      capturedPortsDeps.current.award(earned)

      expect(context.view.announcement.value).toBeNull()
    })

    test('a settled announcement leaves the stage', () => {
      const { context } = makeController()
      emitEffects([earned])

      context.dispatch({ type: 'announcement-settled' })

      expect(context.view.announcement.value).toBeNull()
    })

    test('the announcement carries the key the preview is covered by', () => {
      const { context } = makeController()

      emitEffects([earned])

      expect(context.view.announcement.value.key).toBe('close-call-1')
    })
  })

  describe('card handoff', () => {
    test('a fling landing grades the active card through the engine', () => {
      const { context } = makeController()

      context.dispatch({ type: 'fling-started', card_id: 1, grade: 'good' })
      context.dispatch({ type: 'fling-landed' })

      expect(mockDispatch).toHaveBeenCalledExactlyOnceWith({ type: 'grade', rating: 'good' })
    })

    test('can_edit drops while a fling is in flight', () => {
      const { context } = makeController()

      context.dispatch({ type: 'fling-started', card_id: 1, grade: 'good' })

      expect(context.view.can_edit.value).toBe(false)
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
    const { context } = makeController()

    expect(context.view.position.value).toEqual({
      phase: 'study',
      stage: 'studying',
      overlay: null
    })
  })

  test('openSettings opens the settings overlay and back closes it', () => {
    const { context } = makeController()

    intend(context, { kind: 'open-settings' })
    expect(context.view.position.value.overlay).toEqual({ kind: 'settings' })

    intend(context, { kind: 'back' })
    expect(context.view.position.value.overlay).toBeNull()
  })

  test('startEdit opens the editor on the active card and stopEdit closes it', () => {
    const { context } = makeController()

    intend(context, { kind: 'edit' })
    expect(context.view.editing.value).toBe(true)

    intend(context, { kind: 'stop-edit' })
    expect(context.view.editing.value).toBe(false)
  })

  test('showStats and openCategory move through the summary', () => {
    state.value = 'summary'
    const { context } = makeController()

    intend(context, { kind: 'show-stats' })
    context.selection.onOpenCategory('stuck')

    expect(context.view.open_category.value).toBe('stuck')
  })

  test('dismiss over the cover settings closes the session', () => {
    state.value = 'cover'
    const { context, onClosed } = makeController()
    intend(context, { kind: 'open-settings' })

    intend(context, { kind: 'dismiss' })

    expect(onClosed).toHaveBeenCalledOnce()
  })

  // ── useSummarySelection wiring ───────────────────────────────

  function openSummaryCategory(context, category) {
    setLifecycle('summary')
    intend(context, { kind: 'show-stats' })
    context.selection.onOpenCategory(category)
  }

  test('useSummarySelection receives the engine cards/results, the open category, thresholdFor, and the session card writes', () => {
    results.value = [{ card_id: 1, passed: true }]
    const { context } = makeController()

    const opts = capturedSummarySelectionOptions.current
    expect(opts.cards).toBe(context.view.cards)
    expect(opts.results).toBe(context.view.results)
    expect(opts.results.value).toEqual(results.value)
    expect(opts.thresholdFor).toBe(capturedResolution.current.thresholdFor)
    expect(opts.writes).toBe(mockWrites.current)

    openSummaryCategory(context, 'stuck')
    expect(opts.category.value).toBe('stuck')
  })

  test('openCategory goes through the selection guard, which reaches the navigator', () => {
    state.value = 'summary'
    const { context } = makeController()
    intend(context, { kind: 'show-stats' })

    context.selection.onOpenCategory('stuck')

    expect(context.view.open_category.value).toBe('stuck')
  })

  test('closeCategory returns the navigator to the stats', () => {
    const { context } = makeController()
    openSummaryCategory(context, 'stuck')

    intend(context, { kind: 'close-category' })

    expect(context.view.open_category.value).toBeNull()
    expect(context.view.position.value.view).toEqual({ kind: 'stats' })
  })

  test('useSummarySelection enter/exitSelection drive the navigator selecting mode', () => {
    const { context } = makeController()
    openSummaryCategory(context, 'stuck')
    const opts = capturedSummarySelectionOptions.current

    opts.enterSelection()
    expect(context.view.is_selecting.value).toBe(true)
    expect(opts.is_selecting.value).toBe(true)

    opts.exitSelection()
    expect(context.view.is_selecting.value).toBe(false)
  })

  test('starting and stopping a summary card edit keeps the open category and feeds its id to the selection', () => {
    const { context } = makeController()
    openSummaryCategory(context, 'stuck')
    const opts = capturedSummarySelectionOptions.current

    intend(context, { kind: 'summary-edit', card_id: 1 })
    expect(context.view.open_category.value).toBe('stuck')
    expect(opts.editing_card_id.value).toBe(1)

    intend(context, { kind: 'stop-edit' })
    expect(context.view.open_category.value).toBe('stuck')
    expect(opts.editing_card_id.value).toBeNull()
  })

  test('starting the session from the study context reaches the engine', () => {
    const { context } = makeController()

    intend(context, { kind: 'start' })

    expect(mockDispatch).toHaveBeenCalledExactlyOnceWith({ type: 'start' })
  })

  test('the study context reads the display side from the presenter', () => {
    const { context } = makeController()

    intend(context, { kind: 'flip' })

    expect(context.view.display_side.value).toBe('back')
  })

  // ── can_edit ─────────────────────────────────────────────────────────────

  test('can_edit is true while studying with no overlay', () => {
    const { context } = makeController()
    expect(context.view.can_edit.value).toBe(true)
  })

  test('can_edit is false on the cover', () => {
    state.value = 'cover'
    const { context } = makeController()
    expect(context.view.can_edit.value).toBe(false)
  })

  test('can_edit is false while editing', () => {
    const { context } = makeController()
    intend(context, { kind: 'edit' })
    expect(context.view.can_edit.value).toBe(false)
  })

  test('the host port exit closes the session', () => {
    const { onClosed } = makeController()

    capturedPortsDeps.current.exit()

    expect(onClosed).toHaveBeenCalledOnce()
  })

  test('the exit intent reaches the engine as an exit', () => {
    const { context } = makeController()

    intend(context, { kind: 'exit' })

    expect(mockDispatch).toHaveBeenCalledWith({ type: 'exit' })
  })

  // ── getter wiring passed to sub-composables ─────────────────────────────────

  test('the active writes act on the active card', async () => {
    active_card.value = { id: 1, deck_id: 42 }
    const { context } = makeController()
    const card = context.view.active_card.value

    await context.writes.active.onEditUpdate('front', 'Hello')
    await context.writes.active.onMove()
    await context.writes.active.onDelete()

    expect(mockWrites.current.save).toHaveBeenCalledWith(card, { front_text: 'Hello' })
    expect(mockWrites.current.move).toHaveBeenCalledWith([card])
    expect(mockWrites.current.remove).toHaveBeenCalledWith([card])
  })

  test('the saving flag reads the live session', () => {
    mockSaving.value = true
    const { context } = makeController()

    expect(context.view.saving.value).toBe(true)
  })

  test('the session writes reach the engine through the presenter', () => {
    makeController()

    capturedIntend.current({ kind: 'delete-cards', card_ids: [1] })

    expect(mockDispatch).toHaveBeenCalledWith({ type: 'delete-cards', card_ids: [1] })
  })

  test('the active writes are no-ops without an active card', async () => {
    active_card.value = undefined
    const { context } = makeController()

    await context.writes.active.onEditUpdate('front', 'Hello')
    await context.writes.active.onMove()
    await context.writes.active.onDelete()

    expect(mockWrites.current.save).not.toHaveBeenCalled()
    expect(mockWrites.current.move).not.toHaveBeenCalled()
    expect(mockWrites.current.remove).not.toHaveBeenCalled()
  })

  test('connects the engine to the deck_ids option through the session ports', () => {
    makeController({ deck_ids: [10, 20] })

    expect(capturedConnect.current).toEqual({ deck_ids: [10, 20], ports: mockPorts })
    expect(capturedPortsDeps.current.deck_ids).toEqual([10, 20])
  })

  test('the session ports read the multi_deck_ordering pref', () => {
    makeController()

    mockMultiDeckOrdering.value = 'sequential'

    expect(capturedPortsDeps.current.ordering()).toBe('sequential')
  })

  describe('flipEditingCard', () => {
    function openSummaryEditor(context) {
      setLifecycle('summary')
      intend(context, { kind: 'show-stats' })
      context.selection.onOpenCategory('stuck')
      intend(context, { kind: 'summary-edit', card_id: 1 })
    }

    test('flips the active card while no summary card editor is open', () => {
      const { controller, context } = makeController()

      controller.flipEditingCard()

      expect(context.view.display_side.value).toBe('back')
      expect(capturedSummarySelection.current.flipEditor).not.toHaveBeenCalled()
    })

    test('flips the summary editor while a summary card editor is open', () => {
      const { controller, context } = makeController()
      openSummaryEditor(context)

      controller.flipEditingCard()

      expect(capturedSummarySelection.current.flipEditor).toHaveBeenCalledOnce()
    })
  })
})
