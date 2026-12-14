import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { defineComponent, h, nextTick } from 'vue'
import { SessionStudying } from '@tests/support/views/study-session/sections/session-studying/session-studying.js'
import {
  mockSessionContext,
  useStudySessionContext
} from '@tests/helpers/study-session-context-mock'
import { testPreview } from '@tests/fixtures/study-session'
import { motionStoreStub } from '@tests/fixtures/motion'
import { SlotProbe } from '@tests/support/components/ui-kit/slot-probe/slot-probe.js'

vi.mock(
  '@/views/study-session/composables/study-session-context',
  () => import('@tests/helpers/study-session-context-mock')
)

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motionStoreStub({ quiet: true }) }))

vi.mock('@/sfx/bus', () => ({ emitSfx: vi.fn(), emitHoverSfx: vi.fn() }))

const GESTURES = ['drag-start', 'drag-cancel', 'drag-end']

const CardStageStub = defineComponent({
  name: 'CardStage',
  emits: GESTURES,
  setup(_props, { emit }) {
    return () =>
      h(
        'div',
        { 'data-testid': 'card-stage-stub' },
        GESTURES.map((gesture) =>
          h('button', {
            'data-testid': `card-stage-stub__${gesture}`,
            onClick: () => emit(gesture)
          })
        )
      )
  }
})

const mounted = []

const CARD = { id: 1, deck_id: 1 }

function swept(card_id = CARD.id) {
  return { bank: 'still', shown: { points: 0, fortune: 1 }, arrival: { card_id, beat: 'swept' } }
}

function mountSessionStudying({ active_card = CARD, score_beat = swept() } = {}) {
  mockSessionContext({
    view: {
      active_card,
      score_beat,
      arrival_preview: testPreview(CARD.id, 40),
      session_loadout: ['beginners_luck'],
      handing_off: false,
      departing: null,
      pending_choice: null,
      card_away: false
    },
    handles: {
      registerCardScore: vi.fn(),
      unregisterCardScore: vi.fn(),
      registerLoadout: vi.fn(),
      unregisterLoadout: vi.fn()
    }
  })

  const wrapper = SessionStudying.mount({ global: { stubs: { CardStage: CardStageStub } } })
  mounted.push(wrapper)

  return wrapper
}

function gesture(wrapper, name) {
  return SlotProbe.in(wrapper, `card-stage-stub__${name}`).trigger('click')
}

function view() {
  return useStudySessionContext().view
}

beforeEach(() => {
  mounted.length = 0
})

afterEach(() => {
  while (mounted.length > 0) mounted.pop().unmount()
})

describe('SessionStudying (index.vue)', () => {
  test('renders the card stage, its score label, and the loadout row', () => {
    const wrapper = mountSessionStudying()

    expect(wrapper.main.exists()).toBe(true)
    expect(wrapper.card_stage.exists()).toBe(true)
    expect(wrapper.card_score.exists).toBe(true)
    expect(wrapper.loadout.cards).toHaveLength(1)
  })

  test("shows the active card's score once its sweep has run", () => {
    const wrapper = mountSessionStudying()

    expect(wrapper.card_score.visible).toBe(true)
    expect(wrapper.card_score.points.text()).toBe('+40')
  })

  test('hides the score while the card is held in a drag', async () => {
    const wrapper = mountSessionStudying()

    await gesture(wrapper, 'drag-start')

    expect(wrapper.card_score.visible).toBe(false)
  })

  test.each(['drag-cancel', 'drag-end'])('shows the score again on %s', async (event) => {
    const wrapper = mountSessionStudying()

    await gesture(wrapper, 'drag-start')
    await gesture(wrapper, event)

    expect(wrapper.card_score.visible).toBe(true)
  })

  test('hides the score while the card is away', async () => {
    const wrapper = mountSessionStudying()

    view().card_away.value = true
    await nextTick()

    expect(wrapper.card_score.visible).toBe(false)
  })

  test('shows the score again once the card is back', async () => {
    const wrapper = mountSessionStudying()

    view().card_away.value = true
    await nextTick()
    view().card_away.value = false
    await nextTick()

    expect(wrapper.card_score.visible).toBe(true)
  })

  test('hides the score while a card hands off', async () => {
    const wrapper = mountSessionStudying()

    view().handing_off.value = true
    await nextTick()

    expect(wrapper.card_score.visible).toBe(false)
  })
})
