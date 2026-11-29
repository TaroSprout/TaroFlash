import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { createApp, h, nextTick, ref } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { Rating } from 'ts-fsrs'
import { provideStudySessionController } from '@/views/study-session/composables/session-controller'
import { readStoredSnapshot } from '@/composables/study-session'

const { mockAwaitFlip } = vi.hoisted(() => ({
  mockAwaitFlip: vi.fn().mockResolvedValue(undefined)
}))

vi.mock('@/views/study-session/composables/card-preview', () => ({
  useCardPreview: () => ({ preview_style: ref({}), onDragProgress: vi.fn() })
}))

vi.mock('@/views/study-session/composables/card-handoff', () => ({
  useCardHandoff: () => ({
    next_card_side: ref('cover'),
    onNextCardFlipped: vi.fn(),
    preview_card: ref(undefined),
    handoff: ref(false),
    settleFlip: vi.fn(),
    startHandoff: vi.fn(),
    endHandoff: vi.fn(),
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

vi.mock('@/views/study-session/composables/card-actions', () => ({
  useActiveCardActions: () => ({ onMove: vi.fn(), onDelete: vi.fn() })
}))

vi.mock('@/views/study-session/composables/summary-selection', () => ({
  provideSummarySelection: vi.fn(),
  useSummarySelection: () => ({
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
  })
}))

const { capturedSessionCardsOptions, sessionDecks } = await vi.hoisted(async () => {
  const { ref } = await import('vue')
  return { capturedSessionCardsOptions: { current: null }, sessionDecks: ref([]) }
})

vi.mock('@/views/study-session/composables/session-cards', () => ({
  useSessionCards: (options) => {
    capturedSessionCardsOptions.current = options
    return { retry: vi.fn() }
  }
}))

vi.mock('@/views/study-session/composables/session-prefs', () => ({
  provideSessionPrefs: vi.fn(),
  useSessionPrefs: () => ({
    show_all_ratings: ref(false),
    show_rating_buttons: ref(true),
    show_button_preview: ref(false),
    show_card_preview: ref(true),
    multi_deck_ordering: ref('sequential'),
    is_default: ref(true),
    toggleRatings: vi.fn(),
    resetToDefaults: vi.fn()
  })
}))

const { mockFlushDeckReviews, mockSaveReview } = vi.hoisted(() => ({
  mockFlushDeckReviews: vi.fn(),
  mockSaveReview: vi.fn().mockResolvedValue(undefined)
}))

vi.mock('@/api/reviews', () => ({
  useFlushDeckReviews: () => mockFlushDeckReviews,
  useSaveReviewMutation: () => ({ mutate: vi.fn(), mutateAsync: mockSaveReview }),
  useCloseStudySessionMutation: () => ({ mutateAsync: vi.fn().mockResolvedValue(undefined) })
}))

vi.mock('@/views/study-session/composables/use-study-rewards', () => ({
  useStudyRewards: () => ({
    award: vi.fn(),
    earnings: ref(null),
    isRewarding: () => false
  })
}))

vi.mock('@/stores/notice-store', () => ({
  useNoticeStore: () => ({ error: vi.fn(), success: vi.fn(), warn: vi.fn() })
}))

vi.mock('vue-i18n', () => ({
  useI18n: () => ({ t: (key) => key })
}))

function makeSessionDeck(overrides = {}) {
  return {
    id: 1,
    title: 'Deck',
    starting_side: 'front',
    shuffle: false,
    cover_config: null,
    card_attributes: null,
    desired_retention: 90,
    learning_steps: ['1m', '10m'],
    relearning_steps: ['10m'],
    leech_threshold: 8,
    max_interval: null,
    ...overrides
  }
}

function makeCard(overrides = {}) {
  return { id: 1, deck_id: 1, front_text: 'Q', back_text: 'A', review: null, ...overrides }
}

function bootSession(stored, cards = []) {
  const { deck_ids, dispatch, draft } = capturedSessionCardsOptions.current
  const decks = sessionDecks.value
  const session_id = crypto.randomUUID()
  const queue = draft(cards, decks)
  const at = new Date()

  dispatch({ type: 'opened', deck_ids, stored })
  dispatch({ type: 'bootstrap-loaded', attempt: 1, decks, draft: { session_id, ...queue }, at })
}

function seedSession(cards) {
  bootSession(undefined, cards)
}

const mounted_apps = []

function makeController() {
  sessionDecks.value = [makeSessionDeck()]
  const onClosed = vi.fn()
  let controller

  const app = createApp({
    setup() {
      controller = provideStudySessionController({ deck_ids: [1], onClosed })
      return () => null
    }
  })
  app.mount(document.createElement('div'))
  mounted_apps.push(app)

  return { controller, onClosed, app }
}

beforeEach(() => {
  mockSaveReview.mockReset().mockResolvedValue(undefined)
  sessionDecks.value = []
  sessionStorage.clear()
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  while (mounted_apps.length > 0) mounted_apps.pop().unmount()
})

describe('exiting the session', () => {
  test('clears the snapshot and closes', async () => {
    const { controller, onClosed } = makeController()
    seedSession([makeCard({ id: 1 }), makeCard({ id: 2 })])
    await nextTick()

    controller.exit()
    await nextTick()

    expect(readStoredSnapshot()).toBeUndefined()
    expect(onClosed).toHaveBeenCalledOnce()
  })

  test('a save settling after the exit leaves the snapshot cleared', async () => {
    let resolveSave
    mockSaveReview.mockReturnValueOnce(new Promise((resolve) => (resolveSave = resolve)))
    const { controller } = makeController()
    seedSession([makeCard({ id: 1 }), makeCard({ id: 2 })])
    controller.study.startSession()
    await controller.stage.onCardReviewed(Rating.Good)
    await nextTick()

    controller.exit()
    resolveSave()
    await flushPromises()
    await nextTick()

    expect(readStoredSnapshot()).toBeUndefined()
  })

  test('the stop hold expiring after the exit leaves the snapshot cleared', async () => {
    vi.useFakeTimers()
    mockSaveReview.mockReturnValueOnce(new Promise(() => {}))
    const { controller } = makeController()
    seedSession([makeCard({ id: 1 }), makeCard({ id: 2 })])
    controller.study.startSession()
    await controller.stage.onCardReviewed(Rating.Good)
    controller.navigator.dismiss()
    await nextTick()

    controller.exit()
    await vi.advanceTimersByTimeAsync(1000)
    await nextTick()

    expect(readStoredSnapshot()).toBeUndefined()
  })

  test('unmounting during the stop hold cancels it', async () => {
    vi.useFakeTimers()
    mockSaveReview.mockReturnValueOnce(new Promise(() => {}))
    const { controller, app } = makeController()
    seedSession([makeCard({ id: 1 }), makeCard({ id: 2 })])
    controller.study.startSession()
    await controller.stage.onCardReviewed(Rating.Good)
    controller.navigator.dismiss()
    await nextTick()

    app.unmount()
    mounted_apps.pop()
    await vi.advanceTimersByTimeAsync(1000)

    expect(readStoredSnapshot().entries).toMatchObject([{ card_id: 1, save: 'pending' }])
  })
})
