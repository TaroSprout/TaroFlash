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
import { tileTiltOf } from '@/views/study-session/session-hand/hand-tiles'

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
  hand_offer = null,
  hand_offer_key = null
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
      hand_offer,
      hand_offer_key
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

  test('shows the offered cards in the card area, in offer order', () => {
    const { offer } = mount({ hand_offer: offerOf(4, 2, 3) })
    const area = offer.root.element.parentElement

    expect(offer.root.attributes('aria-label')).toBe('Pick a card to swap in')
    expect(area.dataset.testid).toBe('study-session__card-area')
    expect(offer.cards.map((card) => card.attributes('data-card-id'))).toEqual(['4', '2', '3'])
  })

  test('tilts each offered card the way the hand tiles it', () => {
    const { offer } = mount({ hand_offer: offerOf(4, 2) })
    const tilts = offer.hand_tiles.map((tile) =>
      tile.root.element.style.getPropertyValue('--hand-tile-tilt')
    )

    expect(tilts).toEqual([`${tileTiltOf(4)}deg`, `${tileTiltOf(2)}deg`])
  })

  test("shows each card's recall and difficulty, never its answer or due date", () => {
    const { offer } = mount({ hand_offer: offerOf(2) })
    const [tile] = offer.hand_tiles
    const recall = Math.round(SCHEDULER.forgetting_curve(4, 10) * 100)
    const due = CARDS[1].review.due

    expect(tile.recall.text()).toBe(String(recall))
    expect(tile.difficulty.text()).toBe('4')
    expect(offer.root.text()).not.toContain(ANSWER)
    expect(offer.root.text()).not.toContain(String(due))
  })

  test('tapping an offered card brings it to the front with a Choose button', async () => {
    const { offer } = mount({ hand_offer: offerOf(4, 2, 3) })

    expect(offer.choose.exists()).toBe(false)

    await offer.tiles[0].trigger('click')

    await vi.waitFor(() => expect(offer.choose.exists()).toBe(true))
    expect(offer.cards.map((card) => card.attributes('data-card-id'))).toEqual(['2', '3', '4'])
    expect(offer.cards[2].attributes('data-active')).toBe('true')
    expect(offer.choose.text()).toBe('Choose')
    expect(mockDispatch).not.toHaveBeenCalled()
  })

  test('Choose picks the card in front', async () => {
    const { offer } = mount({ hand_offer: offerOf(4, 2, 3) })

    await offer.tiles[1].trigger('click')
    await vi.waitFor(() => expect(offer.choose.exists()).toBe(true))
    await offer.choose.trigger('click')

    await vi.waitFor(() =>
      expect(mockDispatch).toHaveBeenCalledExactlyOnceWith(
        intent({ kind: 'pick-offer', card_id: 2 })
      )
    )
  })

  test('a press outside the offered cards cancels the offer', () => {
    mount({ hand_offer: offerOf(4, 2, 3) })

    document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))

    expect(mockDispatch).toHaveBeenCalledExactlyOnceWith(intent({ kind: 'cancel-offer' }))
  })

  test('a press on an offered card or the pouch leaves the offer open', () => {
    const { offer, pouch_list } = mount({
      pouch_open: true,
      hand_offer: offerOf(4, 2, 3),
      hand_offer_key: 'draw_again'
    })
    const on_card = new PointerEvent('pointerdown', { bubbles: true })
    const on_pouch = new PointerEvent('pointerdown', { bubbles: true })

    offer.tiles[0].element.dispatchEvent(on_card)
    pouch_list.cards[0].element.dispatchEvent(on_pouch)

    expect(mockDispatch).not.toHaveBeenCalled()
  })

  test('the played power-up shows active and stays tappable while its offer is open', async () => {
    const { pouch_list } = mount({
      pouch_open: true,
      hand_playable: { draw_again: false },
      hand_offer: offerOf(4, 2, 3),
      hand_offer_key: 'draw_again'
    })
    const [card] = pouch_list.cards

    expect(card.attributes('data-dimmed')).toBe('false')
    expect(card.attributes('data-tap-active')).toBe('true')
    expect(pouch_list.counts[0].attributes('data-active')).toBe('true')

    await card.trigger('click')

    await vi.waitFor(() =>
      expect(mockDispatch).toHaveBeenCalledWith(intent({ kind: 'play-hand', key: 'draw_again' }))
    )
  })
})
