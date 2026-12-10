import '@/styles/main.css'

import { describe, test, expect, afterEach, beforeEach, vi } from 'vite-plus/test'
import { defineComponent, h } from 'vue'
import { FSRS, generatorParameters } from 'ts-fsrs'
import { SessionStudying } from '@tests/support/views/study-session/sections/session-studying/session-studying.js'
import {
  intent,
  mockSessionContext,
  sessionDispatch as mockDispatch
} from '@tests/helpers/study-session-context-mock'
import { motionStoreStub } from '@tests/fixtures/motion'
import { reviewedCard } from '@tests/helpers/reviewed-card'

vi.mock(
  '@/views/study-session/composables/study-session-context',
  () => import('@tests/helpers/study-session-context-mock')
)

vi.mock('@/stores/motion', () => ({
  useMotionStore: () => motionStoreStub({ prefers_reduced_motion: true })
}))

const CardStageStub = defineComponent({
  name: 'CardStage',
  setup() {
    return () => h('div', { 'data-testid': 'card-stage-stub' })
  }
})

const SCHEDULER = new FSRS(generatorParameters())
const NOW = new Date()
const DECKS = [{ id: 1, cover_config: { palette: 'green' } }]
const ANSWER = 'the secret answer'

const mounted = []

beforeEach(() => {
  mockDispatch.mockClear()
})

afterEach(() => {
  while (mounted.length > 0) mounted.pop().unmount()
})

function studyCard(id) {
  const card = reviewedCard(NOW, { id, difficulty: 3.6 })

  return { ...card, deck_id: 1, front_text: `front ${id}`, back_text: ANSWER }
}

const CARDS = [1, 2, 3, 4, 5].map(studyCard)

function offerOf(...card_ids) {
  return card_ids.map((card_id) => ({ card_id, deck_id: 1 }))
}

function mount({
  pouch_open = false,
  hand_charges = { draw_again: 1 },
  hand_playable = { draw_again: true },
  hand_offer = null
} = {}) {
  mockSessionContext({
    view: {
      active_card: CARDS[0],
      cards: CARDS,
      decks: DECKS,
      score_beat: { bank: 'still', shown: { points: 0, fortune: 1 }, arrival: null },
      arrival_preview: null,
      session_loadout: [],
      handing_off: false,
      departing: null,
      pouch_open,
      hand_charges,
      hand_playable,
      hand_offer
    },
    decks: { schedulerFor: () => SCHEDULER },
    handles: { registerCardScore: vi.fn(), unregisterCardScore: vi.fn() }
  })

  const wrapper = SessionStudying.mount({
    attachTo: document.body,
    global: { stubs: { CardStage: CardStageStub, transition: false } }
  })
  mounted.push(wrapper)

  return wrapper
}

describe('SessionStudying pouch', () => {
  test('stays hidden while the pouch is closed', () => {
    const { pouch_list } = mount()

    expect(pouch_list.exists).toBe(false)
  })

  test('lists the hand-played power-ups with charges left as play buttons', () => {
    const { pouch_list } = mount({ pouch_open: true })

    expect(pouch_list.root.attributes('aria-label')).toBe('Pouch')
    expect(pouch_list.cards.map((card) => card.attributes('data-key'))).toEqual(['draw_again'])
    expect(pouch_list.cards[0].attributes('aria-label')).toBe('Play Draw Again')
    expect(pouch_list.cards[0].attributes('data-dimmed')).toBe('false')
  })

  test('leaves out a hand-played power-up with no charges left', () => {
    const { pouch_list } = mount({ pouch_open: true, hand_charges: { draw_again: 0 } })

    expect(pouch_list.cards).toHaveLength(0)
  })

  test('tapping Draw Again plays it', async () => {
    const { pouch_list } = mount({ pouch_open: true })

    await pouch_list.cards[0].trigger('click')

    await vi.waitFor(() =>
      expect(mockDispatch).toHaveBeenCalledExactlyOnceWith(
        intent({ kind: 'play-hand', key: 'draw_again' })
      )
    )
  })

  test('dims an unplayable power-up and ignores taps on it', async () => {
    const { pouch_list } = mount({ pouch_open: true, hand_playable: { draw_again: false } })
    const [card] = pouch_list.cards

    await card.trigger('click')

    expect(card.attributes('data-dimmed')).toBe('true')
    expect(card.attributes('aria-disabled')).toBe('true')
    expect(getComputedStyle(pouch_list.faces[0].element).opacity).toBe('0.5')
    expect(mockDispatch).not.toHaveBeenCalled()
  })

  test("shows each power-up's charges left on its card", () => {
    const { pouch_list } = mount({ pouch_open: true, hand_charges: { draw_again: 10 } })

    expect(pouch_list.counts.map((count) => count.text())).toEqual(['×10'])
  })
})

describe('SessionStudying offer', () => {
  test('stays hidden with no offer open', () => {
    const { offer } = mount()

    expect(offer.exists).toBe(false)
  })

  test('shows the offered cards as hand tiles above the loadout', () => {
    const wrapper = mount({ hand_offer: offerOf(4, 2, 3) })
    const { offer } = wrapper

    expect(offer.root.attributes('aria-label')).toBe('Pick a card to swap in')
    expect(offer.tiles.map((tile) => tile.attributes('data-card-id'))).toEqual(['4', '2', '3'])
    expect(offer.tiles.map((tile) => tile.attributes('aria-label'))).toEqual([
      'Swap in card 1',
      'Swap in card 2',
      'Swap in card 3'
    ])
    expect(offer.root.element.parentElement).toBe(wrapper.foot.element)
  })

  test('shows all the offered cards when fewer than three are offered', () => {
    const { offer } = mount({ hand_offer: offerOf(5) })

    expect(offer.tiles).toHaveLength(1)
  })

  test("shows each tile's recall and difficulty, never its answer or due date", () => {
    const { offer } = mount({ hand_offer: offerOf(2) })
    const [tile] = offer.hand_tiles
    const recall = Math.round(SCHEDULER.forgetting_curve(4, 10) * 100)
    const due = CARDS[1].review.due

    expect(tile.recall.text()).toBe(String(recall))
    expect(tile.difficulty.text()).toBe('4')
    expect(offer.root.text()).not.toContain(ANSWER)
    expect(offer.root.text()).not.toContain(String(due))
  })

  test('tapping an offered tile picks it', async () => {
    const { offer } = mount({ hand_offer: offerOf(4, 2, 3) })

    await offer.tiles[1].trigger('click')

    await vi.waitFor(() =>
      expect(mockDispatch).toHaveBeenCalledExactlyOnceWith(
        intent({ kind: 'pick-offer', card_id: 2 })
      )
    )
  })
})
