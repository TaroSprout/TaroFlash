import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { createApp, h, nextTick, ref } from 'vue'
import { Rating } from 'ts-fsrs'
import { provideStudySessionController } from '@/views/study-session/composables/session-controller'
import { useInjectedSessionStudy } from '@/views/study-session/composables/session-study'
import { readStoredSnapshot } from '@/composables/study-session'
import { parseSnapshot } from '@/views/study-session/session-snapshot'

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

// ── Helpers ───────────────────────────────────────────────────────────────────

function makeSessionDeck(overrides = {}) {
  return {
    id: 1,
    title: 'Deck',
    starting_side: 'random',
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

function restoreSession(cards, snapshot) {
  const rolls = snapshot.entries.map(() => Math.random())
  const at = new Date()

  bootSession(snapshot)
  capturedSessionCardsOptions.current.dispatch({
    type: 'restore-loaded',
    attempt: 1,
    cards,
    rolls,
    at
  })
}

const mounted_apps = []

function makeController(deck_ids = [1], decks = [makeSessionDeck({ id: 1 })]) {
  sessionDecks.value = decks
  const onClosed = vi.fn()
  let controller
  let injected

  const Child = {
    setup() {
      injected = useInjectedSessionStudy()
      return () => null
    }
  }

  const Parent = {
    setup() {
      controller = provideStudySessionController({ deck_ids, onClosed })
      return () => h(Child)
    }
  }

  const app = createApp({ render: () => h(Parent) })
  app.mount(document.createElement('div'))
  mounted_apps.push(app)

  return { controller, injected, onClosed }
}

beforeEach(() => {
  mockAwaitFlip.mockClear()
  mockFlushDeckReviews.mockClear()
  sessionDecks.value = []
  sessionStorage.clear()
})

afterEach(() => {
  vi.restoreAllMocks()
  while (mounted_apps.length > 0) mounted_apps.pop().unmount()
})

describe('onCardReviewed — preview flip side agrees with the side the next card opens on', () => {
  test('the side passed to awaitFlip equals display_side once the engine advances to that card', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.9) // random deck -> 'back'

    const { controller } = makeController()
    const c1 = makeCard({ id: 1, deck_id: 1 })
    const c2 = makeCard({ id: 2, deck_id: 1 })

    seedSession([c1, c2])
    controller.study.startSession()

    await controller.stage.onCardReviewed(Rating.Good)

    expect(mockAwaitFlip).toHaveBeenCalledTimes(1)
    const [side_passed_to_flip] = mockAwaitFlip.mock.calls[0]

    expect(side_passed_to_flip).toBe('back')
    expect(controller.study.active_card.value?.id).toBe(c2.id)
    expect(controller.study.display_side.value).toBe(side_passed_to_flip)
  })

  test('holds for a "front"/"back" (non-random) deck as well', async () => {
    const { controller } = makeController([1], [makeSessionDeck({ id: 1, starting_side: 'back' })])
    const c1 = makeCard({ id: 1, deck_id: 1 })
    const c2 = makeCard({ id: 2, deck_id: 1 })

    seedSession([c1, c2])
    controller.study.startSession()

    await controller.stage.onCardReviewed(Rating.Good)

    const [side_passed_to_flip] = mockAwaitFlip.mock.calls[0]
    expect(side_passed_to_flip).toBe('back')
    expect(controller.study.active_card.value?.id).toBe(c2.id)
    expect(controller.study.display_side.value).toBe(side_passed_to_flip)
  })
})

describe('multi-deck merged session — each card resolves from its OWN deck', () => {
  test('a card from deck 2 resolves its starting side from deck 2, not the active deck (deck 1)', async () => {
    const { controller } = makeController(
      [1, 2],
      [
        makeSessionDeck({ id: 1, starting_side: 'front' }),
        makeSessionDeck({ id: 2, starting_side: 'back' })
      ]
    )
    const c1 = makeCard({ id: 1, deck_id: 1 })
    const c2 = makeCard({ id: 2, deck_id: 2 })

    seedSession([c1, c2])
    controller.study.startSession()

    expect(controller.study.display_side.value).toBe('front')

    await controller.stage.onCardReviewed(Rating.Good)

    expect(controller.study.active_card.value?.id).toBe(c2.id)
    expect(controller.study.display_side.value).toBe('back')
  })
})

describe('random-deck sides across a refresh', () => {
  test('a restored session opens each card on the side rolled before the refresh', async () => {
    const random_spy = vi.spyOn(Math, 'random').mockReturnValue(0.9)
    const c1 = makeCard({ id: 1, deck_id: 1 })
    const c2 = makeCard({ id: 2, deck_id: 1 })

    makeController()
    seedSession([c1, c2])
    await nextTick()
    const snapshot = parseSnapshot(readStoredSnapshot())
    mounted_apps.pop().unmount()

    random_spy.mockReturnValue(0.1)
    const { controller } = makeController()
    restoreSession([c1, c2], snapshot)

    expect(controller.study.display_side.value).toBe('back')

    await controller.stage.onCardReviewed(Rating.Good)

    expect(mockAwaitFlip).toHaveBeenCalledExactlyOnceWith('back')
    expect(controller.study.active_card.value?.id).toBe(c2.id)
    expect(controller.study.display_side.value).toBe('back')
  })
})
