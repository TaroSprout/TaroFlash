import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { createApp, h, nextTick, ref } from 'vue'
import { Rating } from 'ts-fsrs'
import { provideStudySessionController } from '@/views/study-session/composables/session-controller'
import { useInjectedSessionStudy } from '@/views/study-session/composables/session-study'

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

const { bootstrap, sessionDecks } = await vi.hoisted(async () => {
  const { ref } = await import('vue')
  return { bootstrap: { resolve: null, restored: [] }, sessionDecks: ref([]) }
})

vi.mock('@/api/cards', () => ({
  useSessionBootstrapQuery: () => ({
    refetch: () => new Promise((resolve) => (bootstrap.resolve = resolve))
  }),
  useCardsByIdsQuery: () => ({
    refetch: () => Promise.resolve({ status: 'success', data: bootstrap.restored })
  })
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

async function settle() {
  for (let tick = 0; tick < 10; tick++) await Promise.resolve()
}

async function bootSession(cards) {
  const decks = sessionDecks.value

  bootstrap.resolve({ status: 'success', data: { decks, cards } })
  await settle()
}

function seedSession(cards) {
  return bootSession(cards)
}

function restoreSession(cards) {
  bootstrap.restored = cards

  return bootSession([])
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
  bootstrap.resolve = null
  bootstrap.restored = []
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

    await seedSession([c1, c2])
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

    await seedSession([c1, c2])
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

    await seedSession([c1, c2])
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
    await seedSession([c1, c2])
    await nextTick()
    mounted_apps.pop().unmount()

    random_spy.mockReturnValue(0.1)
    const { controller } = makeController()
    await restoreSession([c1, c2])

    expect(controller.study.display_side.value).toBe('back')

    await controller.stage.onCardReviewed(Rating.Good)

    expect(mockAwaitFlip).toHaveBeenCalledExactlyOnceWith('back')
    expect(controller.study.active_card.value?.id).toBe(c2.id)
    expect(controller.study.display_side.value).toBe('back')
  })
})
