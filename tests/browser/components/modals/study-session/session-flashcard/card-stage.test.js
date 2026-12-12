import { describe, test, expect, vi, afterEach, beforeEach } from 'vite-plus/test'
import { defineComponent, h, nextTick, ref } from 'vue'
import { gsap } from 'gsap'
import { nextFrames } from '@tests/helpers/settle'
import { CardStage } from '@tests/support/views/study-session/sections/card-stage/card-stage.js'
import { slotStub } from '@tests/helpers/slot-stub'
import { SlotProbe } from '@tests/support/components/ui-kit/slot-probe/slot-probe.js'
import {
  mockSessionContext,
  sessionDispatch as mockDispatch,
  useStudySessionContext
} from '@tests/helpers/study-session-context-mock'
import { motionStoreStub } from '@tests/fixtures/motion'
import { emitSfx } from '@/sfx/bus'

// ── Mocks ─────────────────────────────────────────────────────────────────────

const { preview_style } = await vi.hoisted(async () => {
  const { ref } = await import('vue')
  return { preview_style: ref({}) }
})

const { mockOnDragProgress, preview_options } = vi.hoisted(() => ({
  mockOnDragProgress: vi.fn(),
  preview_options: { current: null }
}))

const loading = ref(false)
const active_card = ref(undefined)
const display_side = ref('front')
const mock_active_card_el = ref(undefined)

vi.mock(
  '@/views/study-session/composables/study-session-context',
  () => import('@tests/helpers/study-session-context-mock')
)

const motion = vi.hoisted(() => ({ reduced: true }))

vi.mock('@/stores/motion', () => ({
  useMotionStore: () => motionStoreStub({ prefers_reduced_motion: motion.reduced })
}))

vi.mock('@/views/study-session/composables/card-preview', () => ({
  useCardPreview: (options) => {
    preview_options.current = options
    return { preview_style, onDragProgress: mockOnDragProgress }
  }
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
  props: ['card', 'side', 'cover_override', 'departing'],
  emits: [
    'started',
    'side-changed',
    'drag-progress',
    'drag-rating',
    'drag-start',
    'drag-cancel',
    'drag-end',
    'flip-in-complete'
  ],
  setup(props, { emit, expose }) {
    // useCoverCarousel reads the active card's element via el(); expose it so the
    // carousel's watcher doesn't blow up resolving the (idle) card element.
    expose({ rate: vi.fn(), el: () => undefined })
    return () =>
      h(
        'div',
        { 'data-testid': 'study-card-stub' },
        ['drag-start', 'drag-cancel', 'drag-end', 'flip-in-complete'].map((gesture) =>
          h('button', {
            'data-testid': `study-card-stub__${gesture}`,
            onClick: () => emit(gesture)
          })
        )
      )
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

// ── Helpers ───────────────────────────────────────────────────────────────────

const OFFER = { key: 'draw_again', kind: 'trade-card', cards: [{ card_id: 2, deck_id: 1 }] }

const mounted = []

function makeCard(id = 1) {
  return { id, deck_id: 1, front: 'Q', back: 'A', state: 'unreviewed' }
}

function mountCardStage(overrides = {}) {
  loading.value = overrides.loading ?? false
  active_card.value = 'active_card' in overrides ? overrides.active_card : undefined
  display_side.value = overrides.display_side ?? 'front'
  const next_card = 'next_card' in overrides ? overrides.next_card : undefined
  mock_active_card_el.value = 'active_card_el' in overrides ? overrides.active_card_el : undefined
  mockSessionContext({
    view: {
      editing: overrides.editing ?? false,
      loading,
      active_card,
      display_side,
      preview_card: 'preview_card' in overrides ? overrides.preview_card : next_card,
      departing: overrides.departing ?? null,
      handing_off: overrides.handoff ?? false,
      preview_side: overrides.next_card_side ?? 'cover',
      pending_choice: overrides.pending_choice ?? null,
      card_away: overrides.card_away ?? Boolean(overrides.pending_choice)
    },
    handles: { activeCardEl: () => mock_active_card_el.value },
    decks: { appearanceFor: () => ({}), covers: ref(overrides.covers ?? []) }
  })

  const wrapper = CardStage.mount({
    attachTo: document.body,
    global: {
      // Vue Test Utils stubs the built-in <transition> by default (no JS
      // hooks fire) — disable that so the enter/leave rise-animation tests
      // below actually exercise onCardBeforeEnter/onCardEnter/onCardLeave.
      stubs: {
        StudyCard: StudyCardStub,
        StudyCardEdit: StudyCardEditStub,
        Card: CardStub,
        transition: false
      }
    }
  })
  mounted.push(wrapper)

  return wrapper
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('CardStage', () => {
  beforeEach(() => {
    mockRegister.mockClear()
    mockCoverCardBeforeEnter.mockClear()
    mockCoverCardEnter.mockClear()
    mockOnDragProgress.mockClear()
    mockDispatch.mockClear()
    mockCycleCoverCard.mockClear()
    mockResetCoverCard.mockClear()
    emitSfx.mockClear()
    motion.reduced = true
  })

  afterEach(() => {
    while (mounted.length > 0) mounted.pop().unmount()
  })

  // ── card_view computed ────────────────────────────────────────

  test('renders nothing in the stage while loading', () => {
    const wrapper = mountCardStage({ loading: true })

    expect(wrapper.study_card.exists()).toBe(false)
    expect(wrapper.study_card_edit.exists()).toBe(false)
  })

  test('shows edit view when editing=true (and not loading)', () => {
    const wrapper = mountCardStage({ loading: false, editing: true, active_card: makeCard() })

    expect(wrapper.study_card_edit.exists()).toBe(true)
    expect(wrapper.study_card.exists()).toBe(false)
  })

  test('shows study-card when not loading and not editing', () => {
    const wrapper = mountCardStage({ loading: false, editing: false, active_card: makeCard() })

    expect(wrapper.study_card.exists()).toBe(true)
  })

  test.each([
    [null, false],
    [OFFER, true]
  ])('with offer %j the stage is inert: %s', (pending_choice, inert) => {
    const wrapper = mountCardStage({ active_card: makeCard(), pending_choice })

    expect(wrapper.container.element.inert).toBe(inert)
  })

  test('stows the study card out of view while an offer is open', () => {
    const wrapper = mountCardStage({
      active_card: makeCard(),
      pending_choice: OFFER
    })

    expect(wrapper.study_card.exists()).toBe(true)
    expect(wrapper.stow.element.style.display).toBe('none')
  })

  test('shows the study card on the side the session gives it, through the return', async () => {
    const wrapper = mountCardStage({
      active_card: makeCard(),
      display_side: 'cover',
      pending_choice: OFFER
    })
    const { view } = useStudySessionContext()

    view.pending_choice.value = null
    await vi.waitFor(() => expect(mockDispatch).toHaveBeenCalledWith({ type: 'card-returned' }))

    expect(wrapper.study_card.props('side')).toBe('cover')

    display_side.value = 'front'
    await nextTick()

    expect(wrapper.study_card.props('side')).toBe('front')
  })

  test('dispatches nothing as an offer sends the card away', async () => {
    mountCardStage({ active_card: makeCard() })
    const { view } = useStudySessionContext()

    view.pending_choice.value = OFFER
    await nextTick()
    await nextFrames()

    expect(mockDispatch).not.toHaveBeenCalled()
  })

  test('sounds the stow flip and the stow as the card stows', async () => {
    mountCardStage({ active_card: makeCard() })
    const { view } = useStudySessionContext()

    view.pending_choice.value = OFFER
    await nextTick()

    expect(emitSfx.mock.calls.map(([role]) => role)).toEqual(['offer.stow-flip', 'offer.stow'])
  })

  test('sounds only the return as the card rises back, leaving its turn to the session', async () => {
    mountCardStage({ active_card: makeCard(), display_side: 'cover', pending_choice: OFFER })
    const { view } = useStudySessionContext()

    view.pending_choice.value = null
    await vi.waitFor(() => expect(mockDispatch).toHaveBeenCalledWith({ type: 'card-returned' }))
    display_side.value = 'front'
    await nextTick()

    expect(emitSfx.mock.calls.map(([role]) => role)).toEqual(['offer.return'])
  })

  test('dispatches card-returned once, when the card has risen back', async () => {
    mountCardStage({ active_card: makeCard(), display_side: 'cover', pending_choice: OFFER })
    const { view } = useStudySessionContext()

    expect(mockDispatch).not.toHaveBeenCalled()

    view.pending_choice.value = null
    await vi.waitFor(() => expect(mockDispatch).toHaveBeenCalled())
    await nextFrames()

    expect(mockDispatch).toHaveBeenCalledExactlyOnceWith({ type: 'card-returned' })
  })

  test('holds card-returned until the return has played out', async () => {
    motion.reduced = false
    mountCardStage({ active_card: makeCard(), display_side: 'cover', pending_choice: OFFER })
    const { view } = useStudySessionContext()

    gsap.ticker.wake()
    view.pending_choice.value = null
    await nextTick()
    await nextFrames()

    expect(mockDispatch).not.toHaveBeenCalled()

    await vi.waitFor(() => expect(mockDispatch).toHaveBeenCalled(), { timeout: 3000 })

    expect(mockDispatch).toHaveBeenCalledExactlyOnceWith({ type: 'card-returned' })
  })

  test('a return cut short dispatches card-returned', async () => {
    motion.reduced = false
    mountCardStage({ active_card: makeCard(), display_side: 'cover', pending_choice: OFFER })
    const { view } = useStudySessionContext()

    view.pending_choice.value = null
    await nextTick()

    expect(mockDispatch).not.toHaveBeenCalled()

    view.pending_choice.value = OFFER
    await nextTick()

    expect(mockDispatch).toHaveBeenCalledWith({ type: 'card-returned' })
  })

  test("the study card's finished flip dispatches flip-in-done", async () => {
    const wrapper = mountCardStage({ active_card: makeCard() })

    await SlotProbe.in(wrapper, 'study-card-stub__flip-in-complete').trigger('click')

    expect(mockDispatch).toHaveBeenCalledExactlyOnceWith({ type: 'flip-in-done' })
  })

  test('shows the stowed study card with no offer open', () => {
    const wrapper = mountCardStage({ active_card: makeCard() })

    expect(wrapper.stow.element.style.display).toBe('')
  })

  test('renders nothing when loading overrides editing', () => {
    const wrapper = mountCardStage({ loading: true, editing: true, active_card: makeCard() })

    expect(wrapper.study_card_edit.exists()).toBe(false)
    expect(wrapper.study_card.exists()).toBe(false)
  })

  // ── preview card ───────────────────────────────────────────────────────────

  test('shows preview card when not loading and next_card is defined', () => {
    const wrapper = mountCardStage({
      loading: false,
      active_card: makeCard(1),
      next_card: makeCard(2),
      next_card_side: 'front'
    })

    expect(wrapper.preview.exists()).toBe(true)
  })

  test('wraps the preview card in the element the deal-in rises', () => {
    const wrapper = mountCardStage({ active_card: makeCard(1), next_card: makeCard(2) })

    expect(wrapper.deal.attributes('data-deal-card')).toBeDefined()
    expect(wrapper.deal.element.contains(wrapper.preview_card.element)).toBe(true)
  })

  test.each([
    [true, true],
    [false, false]
  ])('reveals the preview in full while handing off=%s', (handoff, revealed) => {
    mountCardStage({ active_card: makeCard(1), next_card: makeCard(2), handoff })

    expect(preview_options.current.revealed()).toBe(revealed)
  })

  test('does not show preview card when loading', () => {
    const wrapper = mountCardStage({ loading: true, next_card: makeCard(2) })

    expect(wrapper.preview.exists()).toBe(false)
  })

  test('does not show preview card when next_card is undefined', () => {
    const wrapper = mountCardStage({ loading: false, next_card: undefined })

    expect(wrapper.preview.exists()).toBe(false)
  })

  // ── event delegation straight to the injected controller ─────

  test('study-card @side-changed dispatches the flip intent', () => {
    const wrapper = mountCardStage({ loading: false, active_card: makeCard() })

    wrapper.study_card.vm.$emit('side-changed')

    expect(mockDispatch).toHaveBeenCalledExactlyOnceWith({
      type: 'intent',
      intent: { kind: 'flip' }
    })
  })

  test('study-card @drag-progress delegates to study.onDragProgress', () => {
    const wrapper = mountCardStage({ loading: false, active_card: makeCard() })

    wrapper.study_card.vm.$emit('drag-progress', 0.5, 0)

    expect(mockOnDragProgress).toHaveBeenCalledWith(0.5, 0)
  })

  test('study-card @drag-rating dispatches the primed grade', () => {
    const wrapper = mountCardStage({ loading: false, active_card: makeCard() })

    wrapper.study_card.vm.$emit('drag-rating', 3)

    expect(mockDispatch).toHaveBeenCalledExactlyOnceWith({ type: 'grade-primed', grade: 3 })
  })

  test.each(['drag-start', 'drag-cancel', 'drag-end'])(
    'bubbles the study card %s',
    async (event) => {
      const wrapper = mountCardStage({ active_card: makeCard() })

      await SlotProbe.in(wrapper, `study-card-stub__${event}`).trigger('click')

      expect(wrapper.emitted(event)).toHaveLength(1)
    }
  )

  test('preview card @flip-complete dispatches flip-in-done', () => {
    const wrapper = mountCardStage({
      loading: false,
      active_card: makeCard(1),
      next_card: makeCard(2)
    })

    wrapper.preview_card.vm.$emit('flip-complete')

    expect(mockDispatch).toHaveBeenCalledExactlyOnceWith({ type: 'flip-in-done' })
  })

  test('unmounting the stage dispatches nothing', () => {
    const wrapper = mountCardStage({ active_card: makeCard(2), preview_card: makeCard(2) })

    wrapper.unmount()

    expect(mockDispatch).not.toHaveBeenCalled()
  })

  test('the preview shows the handoff card rather than the next card', () => {
    const wrapper = mountCardStage({
      active_card: makeCard(2),
      next_card: makeCard(3),
      preview_card: makeCard(2),
      handoff: true
    })

    expect(wrapper.preview_card.attributes('id')).toBe('2')
  })

  test('keeps the departing card on stage while it flies, over the incoming active card', () => {
    const outgoing = makeCard(1)
    const wrapper = mountCardStage({
      active_card: makeCard(2),
      departing: { card: outgoing, side: 'back' }
    })

    const study_card = wrapper.study_card
    expect(study_card.props('card')).toEqual(outgoing)
    expect(study_card.props('departing')).toBe(true)
  })

  test('the resting active card is not departing', () => {
    const wrapper = mountCardStage({ active_card: makeCard(1) })

    expect(wrapper.study_card.props('departing')).toBe(false)
  })

  test('hides the study-card during a handoff', () => {
    const wrapper = mountCardStage({
      active_card: makeCard(2),
      preview_card: makeCard(2),
      handoff: true
    })

    expect(wrapper.study_card.exists()).toBe(false)
  })

  // ── edit-update forwarding ─────────────────────────────────────────────────

  test('study-card-edit @update dispatches an edit-face intent', () => {
    const wrapper = mountCardStage({ loading: false, editing: true, active_card: makeCard() })

    wrapper.study_card_edit.vm.$emit('update', 'front', 'new text')

    expect(mockDispatch).toHaveBeenCalledExactlyOnceWith({
      type: 'intent',
      intent: { kind: 'edit-face', side: 'front', text: 'new text' }
    })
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

  test('the carousel holds while an offer turns the card to its cover', async () => {
    const el = document.createElement('div')
    mountCardStage({
      display_side: 'cover',
      active_card: makeCard(),
      active_card_el: el,
      covers: [{ id: 1 }, { id: 2 }],
      pending_choice: OFFER
    })
    await nextFrames()

    expect(mockCycleCoverCard).not.toHaveBeenCalled()
  })

  test('the carousel holds while the card returns on its cover', async () => {
    const el = document.createElement('div')
    mountCardStage({
      display_side: 'cover',
      active_card: makeCard(),
      active_card_el: el,
      covers: [{ id: 1 }, { id: 2 }],
      card_away: true
    })
    await nextFrames()

    expect(mockCycleCoverCard).not.toHaveBeenCalled()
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

    test('skips the rise animation for a chosen card mounting on its cover while away', async () => {
      const wrapper = mountCardStage({
        active_card: makeCard(1),
        display_side: 'cover',
        pending_choice: OFFER
      })
      const { view } = useStudySessionContext()

      view.pending_choice.value = null
      active_card.value = makeCard(2)
      await nextFrames()

      expect(wrapper.study_card.props('card').id).toBe(2)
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
