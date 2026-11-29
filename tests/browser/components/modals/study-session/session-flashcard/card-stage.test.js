import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { mount } from '@vue/test-utils'
import { defineComponent, h, nextTick } from 'vue'
import { nextFrames } from '@tests/helpers/settle'
import CardStage from '@/views/study-session/session-studying/card/card-stage.vue'
import { PrimedGradeKey } from '@/views/study-session/session-studying/card/primed-grade-context'
import { slotStub } from '@tests/helpers/slot-stub'

// ── Mocks ─────────────────────────────────────────────────────────────────────

const {
  loading,
  editing,
  active_card,
  rating_times,
  display_side,
  next_card,
  preview_card,
  handoff,
  announcement,
  next_card_side,
  preview_style,
  show_all_ratings,
  show_card_preview,
  mock_active_card_el,
  mock_covers
} = await vi.hoisted(async () => {
  const { ref } = await import('vue')
  return {
    loading: ref(false),
    editing: ref(false),
    active_card: ref(undefined),
    rating_times: ref({ bare: {}, label: {} }),
    display_side: ref('front'),
    next_card: ref(undefined),
    preview_card: ref(undefined),
    handoff: ref(false),
    announcement: ref(null),
    next_card_side: ref('cover'),
    preview_style: ref({}),
    show_all_ratings: ref(false),
    show_card_preview: ref(true),
    mock_active_card_el: ref(undefined),
    mock_covers: ref([])
  }
})

const {
  mockStartSession,
  mockFlipCurrentCard,
  mockOnCardReviewed,
  mockOnDragProgress,
  mockOnNextCardFlipped,
  mockOnAnnouncementDone,
  mockSettleFlip,
  mockOnEditUpdate
} = vi.hoisted(() => ({
  mockOnAnnouncementDone: vi.fn(),
  mockSettleFlip: vi.fn(),
  mockStartSession: vi.fn(),
  mockFlipCurrentCard: vi.fn(),
  mockOnCardReviewed: vi.fn(),
  mockOnDragProgress: vi.fn(),
  mockOnNextCardFlipped: vi.fn(),
  mockOnEditUpdate: vi.fn()
}))

vi.mock('@/views/study-session/composables/session-navigator', () => ({
  useInjectedSessionNavigator: () => ({ editing })
}))

vi.mock('@/views/study-session/composables/session-prefs', () => ({
  useInjectedSessionPrefs: () => ({ show_all_ratings, show_card_preview })
}))

vi.mock('@/views/study-session/composables/session-study', () => ({
  useInjectedSessionStudy: () => ({
    loading,
    active_card,
    rating_times,
    display_side,
    next_card,
    startSession: mockStartSession,
    flipCurrentCard: mockFlipCurrentCard,
    onEditUpdate: mockOnEditUpdate
  })
}))

vi.mock('@/views/study-session/composables/card-stage', () => ({
  useInjectedCardStage: () => ({
    preview_card,
    handoff,
    announcement,
    next_card_side,
    preview_style,
    onAnnouncementDone: mockOnAnnouncementDone,
    settleFlip: mockSettleFlip,
    onCardReviewed: mockOnCardReviewed,
    onDragProgress: mockOnDragProgress,
    onNextCardFlipped: mockOnNextCardFlipped,
    activeCardEl: () => mock_active_card_el.value
  })
}))

// Single-cover (idle) resolution keeps the cover carousel inert by default.
vi.mock('@/views/study-session/deck-resolution', () => ({
  useDeckResolution: () => ({ appearanceFor: () => ({}), covers: mock_covers })
}))

const { mockCycleCoverCard, mockResetCoverCard } = vi.hoisted(() => ({
  mockCycleCoverCard: vi.fn(() => ({ eventCallback: vi.fn(), kill: vi.fn() })),
  mockResetCoverCard: vi.fn()
}))

vi.mock('@/utils/animations/cover-carousel', () => ({
  cycleCoverCard: (...args) => mockCycleCoverCard(...args),
  resetCoverCard: (...args) => mockResetCoverCard(...args)
}))

const { mockRegister } = vi.hoisted(() => ({
  mockRegister: vi.fn().mockReturnValue(() => {})
}))

vi.mock('@/composables/ui/gestures', () => ({
  useGestures: vi.fn(() => ({ register: mockRegister }))
}))

vi.mock('@/stores/shortcuts', () => ({
  useShortcuts: vi.fn(() => ({
    register: vi.fn(),
    dispose: vi.fn(),
    clearScope: vi.fn()
  }))
}))

vi.mock('@/sfx/bus', () => ({
  emitSfx: vi.fn(),
  emitStudySfx: vi.fn(),
  emitHoverSfx: vi.fn()
}))

const { mockCoverCardBeforeEnter, mockCoverCardEnter } = vi.hoisted(() => ({
  mockCoverCardBeforeEnter: vi.fn(),
  mockCoverCardEnter: vi.fn((_el, done) => {
    done()
    return { kill: vi.fn() }
  })
}))

vi.mock('@/utils/animations/session-intro', () => ({
  coverCardBeforeEnter: mockCoverCardBeforeEnter,
  coverCardEnter: mockCoverCardEnter
}))

// ── Stubs ─────────────────────────────────────────────────────────────────────

const StudyCardStub = defineComponent({
  name: 'StudyCard',
  props: ['card', 'side', 'rating_labels', 'show_all_ratings', 'cover_override'],
  emits: ['started', 'side-changed', 'reviewed', 'drag-progress', 'drag-rating'],
  setup(props, { expose }) {
    // useCoverCarousel reads the active card's element via el(); expose it so the
    // carousel's watcher doesn't blow up resolving the (idle) card element.
    expose({ rate: vi.fn(), el: () => undefined })
    return () =>
      h('div', {
        'data-testid': 'study-card-stub',
        'data-show-all-ratings': props.show_all_ratings ?? null
      })
  }
})

const StudyCardEditStub = defineComponent({
  name: 'StudyCardEdit',
  props: ['card', 'side'],
  emits: ['update'],
  setup: () => slotStub('study-card-edit-stub')
})

const CardStub = defineComponent({
  name: 'Card',
  props: ['side', 'card_attributes', 'cover_config'],
  emits: ['flip-complete'],
  setup: () => slotStub('card-stub')
})

const AwardAnnouncementStub = defineComponent({
  name: 'AwardAnnouncement',
  props: ['announcement', 'cover'],
  emits: ['exit-start', 'done'],
  setup: (_props, { emit }) =>
    slotStub('award-announcement-stub', () => [
      h('button', { 'data-testid': 'award-exit', onClick: () => emit('exit-start', 0.25) }),
      h('button', { 'data-testid': 'award-done', onClick: () => emit('done') })
    ])
})

// ── Helpers ───────────────────────────────────────────────────────────────────

function makeCard(id = 1) {
  return { id, deck_id: 1, front: 'Q', back: 'A', state: 'unreviewed' }
}

function mountCardStage(overrides = {}) {
  loading.value = overrides.loading ?? false
  editing.value = overrides.editing ?? false
  active_card.value = 'active_card' in overrides ? overrides.active_card : undefined
  rating_times.value = overrides.rating_times ?? { bare: {}, label: {} }
  display_side.value = overrides.display_side ?? 'front'
  next_card.value = 'next_card' in overrides ? overrides.next_card : undefined
  preview_card.value = 'preview_card' in overrides ? overrides.preview_card : next_card.value
  handoff.value = overrides.handoff ?? false
  announcement.value = overrides.announcement ?? null
  next_card_side.value = overrides.next_card_side ?? 'cover'
  show_all_ratings.value = overrides.show_all_ratings ?? false
  show_card_preview.value = overrides.show_card_preview ?? true
  mock_active_card_el.value = 'active_card_el' in overrides ? overrides.active_card_el : undefined
  mock_covers.value = overrides.covers ?? []

  return mount(CardStage, {
    attachTo: document.body,
    global: {
      // Vue Test Utils stubs the built-in <transition> by default (no JS
      // hooks fire) — disable that so the enter/leave rise-animation tests
      // below actually exercise onCardBeforeEnter/onCardEnter/onCardLeave.
      stubs: {
        StudyCard: StudyCardStub,
        StudyCardEdit: StudyCardEditStub,
        Card: CardStub,
        AwardAnnouncement: AwardAnnouncementStub,
        transition: false
      },
      provide: {
        [PrimedGradeKey]: { value: null }
      }
    }
  })
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('CardStage', () => {
  beforeEach(() => {
    mockRegister.mockClear()
    mockCoverCardBeforeEnter.mockClear()
    mockCoverCardEnter.mockClear()
    mockStartSession.mockClear()
    mockFlipCurrentCard.mockClear()
    mockOnCardReviewed.mockClear()
    mockOnDragProgress.mockClear()
    mockOnNextCardFlipped.mockClear()
    mockOnAnnouncementDone.mockClear()
    mockSettleFlip.mockClear()
    mockOnEditUpdate.mockClear()
    mockCycleCoverCard.mockClear()
    mockResetCoverCard.mockClear()
  })

  // ── card_view computed ────────────────────────────────────────

  test('renders nothing in the stage while loading', () => {
    const wrapper = mountCardStage({ loading: true })

    expect(wrapper.find('[data-testid="study-card-stub"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="study-card-edit-stub"]').exists()).toBe(false)
  })

  test('shows edit view when editing=true (and not loading)', () => {
    const wrapper = mountCardStage({ loading: false, editing: true, active_card: makeCard() })

    expect(wrapper.find('[data-testid="study-card-edit-stub"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="study-card-stub"]').exists()).toBe(false)
  })

  test('shows study-card when not loading and not editing', () => {
    const wrapper = mountCardStage({ loading: false, editing: false, active_card: makeCard() })

    expect(wrapper.find('[data-testid="study-card-stub"]').exists()).toBe(true)
  })

  test('renders nothing when loading overrides editing', () => {
    const wrapper = mountCardStage({ loading: true, editing: true, active_card: makeCard() })

    expect(wrapper.find('[data-testid="study-card-edit-stub"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="study-card-stub"]').exists()).toBe(false)
  })

  // ── preview card ───────────────────────────────────────────────────────────

  test('shows preview card when not loading and next_card is defined', () => {
    const wrapper = mountCardStage({
      loading: false,
      active_card: makeCard(1),
      next_card: makeCard(2),
      next_card_side: 'front'
    })

    expect(wrapper.find('[data-testid="study-card__preview"]').exists()).toBe(true)
  })

  test('does not show preview card when loading', () => {
    const wrapper = mountCardStage({ loading: true, next_card: makeCard(2) })

    expect(wrapper.find('[data-testid="study-card__preview"]').exists()).toBe(false)
  })

  test('does not show preview card when next_card is undefined', () => {
    const wrapper = mountCardStage({ loading: false, next_card: undefined })

    expect(wrapper.find('[data-testid="study-card__preview"]').exists()).toBe(false)
  })

  // ── rating_times.label forwarding, gated on show_card_preview ─

  test('forwards rating_times.label as rating_labels when show_card_preview is true', () => {
    const labels = { some: 'label-record' }
    const wrapper = mountCardStage({
      loading: false,
      active_card: makeCard(),
      rating_times: { bare: {}, label: labels },
      show_card_preview: true
    })

    expect(wrapper.findComponent(StudyCardStub).props('rating_labels')).toEqual(labels)
  })

  test('rating_labels is undefined on the active study-card when show_card_preview is false', () => {
    const wrapper = mountCardStage({
      loading: false,
      active_card: makeCard(),
      rating_times: { bare: {}, label: { some: 'label-record' } },
      show_card_preview: false
    })

    expect(wrapper.findComponent(StudyCardStub).props('rating_labels')).toBeUndefined()
  })

  // ── event delegation straight to the injected controller ─────

  test('study-card @started delegates to study.startSession', () => {
    const wrapper = mountCardStage({ loading: false, active_card: makeCard() })

    wrapper.findComponent(StudyCardStub).vm.$emit('started')

    expect(mockStartSession).toHaveBeenCalledOnce()
  })

  test('study-card @side-changed delegates to study.flipCurrentCard', () => {
    const wrapper = mountCardStage({ loading: false, active_card: makeCard() })

    wrapper.findComponent(StudyCardStub).vm.$emit('side-changed')

    expect(mockFlipCurrentCard).toHaveBeenCalledOnce()
  })

  test('study-card @reviewed delegates to study.onCardReviewed with the grade', async () => {
    const wrapper = mountCardStage({ loading: false, active_card: makeCard() })
    const { Rating } = await import('ts-fsrs')

    wrapper.findComponent(StudyCardStub).vm.$emit('reviewed', Rating.Good)

    expect(mockOnCardReviewed).toHaveBeenCalledWith(Rating.Good)
  })

  test('study-card @drag-progress delegates to study.onDragProgress', () => {
    const wrapper = mountCardStage({ loading: false, active_card: makeCard() })

    wrapper.findComponent(StudyCardStub).vm.$emit('drag-progress', 0.5, 0)

    expect(mockOnDragProgress).toHaveBeenCalledWith(0.5, 0)
  })

  test('study-card @drag-rating sets the primed_grade context ref', () => {
    const primed = { value: null }
    loading.value = false
    editing.value = false
    active_card.value = makeCard()

    const wrapper = mount(CardStage, {
      attachTo: document.body,
      global: {
        stubs: { StudyCard: StudyCardStub, StudyCardEdit: StudyCardEditStub, Card: CardStub },
        provide: { [PrimedGradeKey]: primed }
      }
    })

    wrapper.findComponent(StudyCardStub).vm.$emit('drag-rating', 3)

    expect(primed.value).toBe(3)
  })

  test('forwards show_all_ratings from the prefs to study-card', () => {
    const wrapper = mountCardStage({
      loading: false,
      active_card: makeCard(),
      show_all_ratings: true
    })

    expect(wrapper.findComponent(StudyCardStub).props('show_all_ratings')).toBe(true)
  })

  test('preview card @flip-complete delegates to study.onNextCardFlipped', () => {
    const wrapper = mountCardStage({
      loading: false,
      active_card: makeCard(1),
      next_card: makeCard(2)
    })

    wrapper.findComponent(CardStub).vm.$emit('flip-complete')

    expect(mockOnNextCardFlipped).toHaveBeenCalledOnce()
  })

  test('settles a pending preview flip when the stage unmounts', () => {
    const wrapper = mountCardStage({ active_card: makeCard(2), preview_card: makeCard(2) })

    wrapper.unmount()

    expect(mockSettleFlip).toHaveBeenCalledOnce()
  })

  test('the preview shows the handoff card rather than the next card', () => {
    const wrapper = mountCardStage({
      active_card: makeCard(2),
      next_card: makeCard(3),
      preview_card: makeCard(2),
      handoff: true
    })

    expect(wrapper.find('[data-testid="card-stub"]').attributes('id')).toBe('2')
  })

  test('hides the study-card during a handoff', () => {
    const wrapper = mountCardStage({
      active_card: makeCard(2),
      preview_card: makeCard(2),
      handoff: true
    })

    expect(wrapper.find('[data-testid="study-card-stub"]').exists()).toBe(false)
  })

  test('renders no announcement when none is current', () => {
    const wrapper = mountCardStage({ active_card: makeCard(1) })

    expect(wrapper.findComponent(AwardAnnouncementStub).exists()).toBe(false)
  })

  test('renders the current announcement after the preview, on the preview cover', () => {
    const current = { key: 'close-call-1', reward: 'study.close_call' }
    const wrapper = mountCardStage({
      active_card: makeCard(2),
      preview_card: makeCard(2),
      handoff: true,
      announcement: current
    })

    const stage = wrapper.find('[data-testid="study-card__container"]').element
    const order = [...stage.children].map((el) => el.dataset.testid)
    const stub = wrapper.findComponent(AwardAnnouncementStub)

    expect(order.indexOf('study-card__announcement')).toBeGreaterThan(
      order.indexOf('study-card__preview')
    )
    expect(stub.props('announcement')).toEqual(current)
    expect(stub.props('cover')).toEqual({})
  })

  test('an announcement exit drives the preview in over its duration', async () => {
    const wrapper = mountCardStage({
      active_card: makeCard(2),
      preview_card: makeCard(2),
      handoff: true,
      announcement: { key: 'close-call-1', reward: 'study.close_call' }
    })

    await wrapper.find('[data-testid="award-exit"]').trigger('click')

    expect(mockOnDragProgress).toHaveBeenCalledWith(1, 0.25)
  })

  test('an announcement done settles it', async () => {
    const wrapper = mountCardStage({
      active_card: makeCard(2),
      announcement: { key: 'close-call-1', reward: 'study.close_call' }
    })

    await wrapper.find('[data-testid="award-done"]').trigger('click')

    expect(mockOnAnnouncementDone).toHaveBeenCalledOnce()
  })

  // ── edit-update forwarding ─────────────────────────────────────────────────

  test('study-card-edit @update delegates to study.onEditUpdate', () => {
    const wrapper = mountCardStage({ loading: false, editing: true, active_card: makeCard() })

    wrapper.findComponent(StudyCardEditStub).vm.$emit('update', 'front', 'new text')

    expect(mockOnEditUpdate).toHaveBeenCalledWith('front', 'new text')
  })

  // ── cover carousel wiring: controller.activeCardEl feeds the carousel ─────

  test('the carousel runs while activeCardEl resolves an element and multiple covers are in play', async () => {
    const el = document.createElement('div')
    mountCardStage({
      display_side: 'cover',
      active_card: makeCard(),
      active_card_el: el,
      covers: [{ id: 1 }, { id: 2 }]
    })
    await nextFrames()

    expect(mockCycleCoverCard).toHaveBeenCalledWith(el, expect.any(Function))
  })

  test('the carousel stops once the active card handle clears (activeCardEl returns undefined)', async () => {
    const el = document.createElement('div')
    mountCardStage({
      display_side: 'cover',
      active_card: makeCard(),
      active_card_el: el,
      covers: [{ id: 1 }, { id: 2 }]
    })
    await nextFrames()
    const timeline = mockCycleCoverCard.mock.results.at(-1)?.value

    mock_active_card_el.value = undefined
    await nextTick()
    await nextFrames()

    // No element left to reset — stopping the carousel only kills the in-flight timeline.
    expect(timeline.kill).toHaveBeenCalled()
  })

  // ── transition hooks: cover-card rise only on the cover side ──────────────

  describe('card enter transition', () => {
    test('runs the cover-card rise animation when the study-card enters on the cover side', async () => {
      mountCardStage({ loading: true })
      loading.value = false
      active_card.value = makeCard()
      display_side.value = 'cover'
      await nextFrames()

      expect(mockCoverCardBeforeEnter).toHaveBeenCalled()
      expect(mockCoverCardEnter).toHaveBeenCalled()
    })

    test('skips the rise animation (resolves immediately) when the entering card is not on the cover side', async () => {
      mountCardStage({ loading: true })
      loading.value = false
      active_card.value = makeCard()
      display_side.value = 'front'
      await nextFrames()

      expect(mockCoverCardBeforeEnter).not.toHaveBeenCalled()
      expect(mockCoverCardEnter).not.toHaveBeenCalled()
    })

    test('kills the in-flight rise tween on unmount', async () => {
      const wrapper = mountCardStage({ loading: true })
      loading.value = false
      active_card.value = makeCard()
      display_side.value = 'cover'
      await nextFrames()
      const tween = mockCoverCardEnter.mock.results.at(-1)?.value

      wrapper.unmount()

      expect(tween?.kill).toHaveBeenCalled()
    })
  })
})
