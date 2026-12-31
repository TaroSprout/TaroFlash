import '@/styles/main.css'

import { describe, test, expect, afterEach, beforeEach, vi } from 'vite-plus/test'
import { defineComponent, h, nextTick } from 'vue'
import { gsap } from 'gsap'
import { SessionStudying } from '@tests/support/views/study-session/sections/session-studying/session-studying.js'
import {
  intent,
  mockSessionContext,
  sessionDispatch as mockDispatch,
  useStudySessionContext
} from '@tests/helpers/study-session-context-mock'
import { motionStoreStub } from '@tests/fixtures/motion'
import { reviewedCard } from '@tests/helpers/reviewed-card'
import { callsWith } from '@tests/helpers/spies'
import { styledEl } from '@tests/helpers/styled-el'
import { tileJitterOf, tileTiltOf } from '@/views/study-session/session-hand/hand-tiles'

vi.mock(
  '@/views/study-session/composables/study-session-context',
  () => import('@tests/helpers/study-session-context-mock')
)

const motion = vi.hoisted(() => ({ reduced: true }))
const sfx = vi.hoisted(() => ({ emitSfx: vi.fn(), emitHoverSfx: vi.fn() }))

vi.mock('@/sfx/bus', () => sfx)

vi.mock('@/stores/motion', () => ({
  useMotionStore: () => motionStoreStub({ prefers_reduced_motion: motion.reduced })
}))

const CardStageStub = defineComponent({
  name: 'CardStage',
  setup() {
    return () => h('div', { 'data-testid': 'card-stage-stub' })
  }
})

const RaisedCardStageStub = defineComponent({
  name: 'CardStage',
  setup() {
    return () =>
      h('div', {
        'data-testid': 'card-stage-stub',
        style: 'position: fixed; inset: 0; z-index: 10'
      })
  }
})

const NOW = new Date()
const DECKS = [{ id: '1', cover_config: { palette: 'green' } }]
const CARD_TRAITS = {
  1: ['learning', 'hard', 'overdue'],
  2: ['mature', 'hard'],
  3: ['learning'],
  4: ['mature', 'hard', 'overdue'],
  5: ['overdue']
}
const ANSWER = 'the secret answer'

const mounted = []
const hosts = []
const DESKTOP_DIALOG = { width: 400, height: 596 }
const PHONE_SHEET = { width: 347, height: 575 }

beforeEach(() => {
  mockDispatch.mockClear()
  sfx.emitSfx.mockClear()
  motion.reduced = true
})

function shuffles() {
  return callsWith(sfx.emitSfx, 'card.shuffle').length
}

afterEach(() => {
  while (mounted.length > 0) mounted.pop().unmount()
  while (hosts.length > 0) hosts.pop().remove()
})

function studyCard(id) {
  const card = reviewedCard(NOW, { id: String(id), lapses: 3, reps: 6 })

  return { ...card, deck_id: '1', front_text: `front ${id}`, back_text: ANSWER }
}

const CARDS = [1, 2, 3, 4, 5].map(studyCard)

function hostOf({ width, height }) {
  const host = styledEl(`display: grid; width: ${width}px; height: ${height}px`)
  hosts.push(host)

  return host
}

function offerOf(...card_ids) {
  const cards = card_ids.map((id) => ({ card_id: String(id), deck_id: '1' }))

  return { key: 'draw_again', kind: 'trade-card', cards }
}

async function tapCard(offer, id) {
  await tileOf(offer, id).trigger('click')
  await vi.waitFor(() => expect(offer.choose.exists()).toBe(true))
}

function selectedIds(offer) {
  return offer.cards
    .filter((card) => card.attributes('data-active') === 'true')
    .map((card) => card.attributes('data-card-id'))
}

function orderOf(offer) {
  return offer.cards.map((card) => card.attributes('data-card-id'))
}

const TUCK_SHARE = 0.5

function boxesOf(offer) {
  const entries = offer.cards.map((card) => [
    card.attributes('data-card-id'),
    card.element.querySelector('[data-testid="hand-tile"]').getBoundingClientRect()
  ])

  return Object.fromEntries(entries)
}

function tappableOf(offer, id) {
  return tileOf(offer, id).element
}

function tileOf(offer, id) {
  return offer.tiles[orderOf(offer).indexOf(id)]
}

function riserOf(offer, id) {
  return offer.root.element.querySelector(`[data-card-id="${id}"] [data-offer-rise]`)
}

function filterTransitionOf(el) {
  return el.getAnimations().find((animation) => animation.transitionProperty === 'filter')
}

async function traceFrames(offer, id, ms) {
  const frames = []
  const start = performance.now()

  while (performance.now() - start < ms) {
    await new Promise((resolve) => requestAnimationFrame(resolve))
    frames.push({
      at: gsap.ticker.time,
      order: orderOf(offer).join(),
      top: riserOf(offer, id).getBoundingClientRect().top,
      boxes: boxesOf(offer),
      shuffles: shuffles()
    })
  }

  return frames
}

function speedBetween(from, to) {
  const on_time_frames = Math.max(1, (to.at - from.at) * 60)

  return Math.abs(to.top - from.top) / on_time_frames
}

function hitsOf(card) {
  const box = card.element.getBoundingClientRect()
  const xs = Array.from({ length: Math.floor(box.width / 4) }, (_, i) => box.left + 2 + i * 4)
  const ys = Array.from({ length: Math.floor(box.height / 8) }, (_, i) => box.top + 2 + i * 8)
  const points = xs.flatMap((x) => ys.map((y) => document.elementFromPoint(x, y)))

  return points.filter((hit) => card.element.contains(hit)).length
}

function mount({
  pouch_open = false,
  hand_charges = { draw_again: 1 },
  hand_playable = { draw_again: true },
  pending_choice = null,
  card_away = pending_choice !== null,
  arrival = null,
  size = DESKTOP_DIALOG,
  stage = CardStageStub
} = {}) {
  mockSessionContext({
    view: {
      active_card: CARDS[0],
      cards: CARDS,
      decks: DECKS,
      score_beat: { bank: 'still', shown: { points: 0, fortune: 1 }, arrival },
      arrival_preview: null,
      session_loadout: [],
      handing_off: false,
      departing: null,
      pouch_open,
      hand_charges,
      hand_playable,
      pending_choice,
      card_away,
      card_traits: CARD_TRAITS
    },
    handles: {
      registerCardScore: vi.fn(),
      unregisterCardScore: vi.fn(),
      registerLoadout: vi.fn(),
      unregisterLoadout: vi.fn()
    }
  })

  const wrapper = SessionStudying.mount({
    attachTo: hostOf(size),
    global: { stubs: { CardStage: stage, transition: false } }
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
        intent({ kind: 'power-up', act: { kind: 'play', key: 'draw_again' } })
      )
    )
  })

  test('the open pouch shows above the study card', () => {
    const { pouch_list } = mount({ pouch_open: true, stage: RaisedCardStageStub })
    const box = pouch_list.root.element.getBoundingClientRect()
    const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)

    expect(pouch_list.root.element.contains(hit)).toBe(true)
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

  test('shows the offered cards in the card area, each left card stacked over the next', () => {
    const { offer } = mount({ pending_choice: offerOf(4, 2, 3) })
    const area = offer.root.element.parentElement

    expect(offer.root.attributes('aria-label')).toBe('Pick a card to swap in')
    expect(area.dataset.testid).toBe('study-session__card-area')
    expect(offer.cards.map((card) => card.attributes('data-card-id'))).toEqual(['3', '2', '4'])
  })

  test('tilts each offered card twice the hand tile tilt', () => {
    const { offer } = mount({ pending_choice: offerOf(4, 2) })
    const tilts = offer.hand_tiles.map((tile) =>
      tile.root.element.style.getPropertyValue('--hand-tile-tilt')
    )

    expect(tilts).toEqual([`${tileTiltOf('2') * 2}deg`, `${tileTiltOf('4') * 2}deg`])
  })

  test.each([
    [4, 2, 3],
    [1, 5, 2],
    [3, 1, 4],
    [5, 4, 1]
  ])('leaves every trait stack uncovered on offered cards %i, %i, %i', (...ids) => {
    const { offer } = mount({ pending_choice: offerOf(...ids) })
    const uncovered = offer.cards.map((card, index) => {
      const traits = offer.hand_tiles[index].traits.element.getBoundingClientRect()
      const top = document.elementFromPoint(
        traits.left + traits.width / 2,
        traits.top + traits.height / 2
      )

      return card.element.contains(top)
    })

    expect(uncovered).toEqual([true, true, true])
  })

  test('nudges each offered card by its own fixed offset', () => {
    const { offer } = mount({ pending_choice: offerOf(4, 2) })
    const nudges = offer.cards.map(({ element }) => [
      element.style.getPropertyValue('--offer-jitter-x'),
      element.style.getPropertyValue('--offer-jitter-y')
    ])
    const expected = ['2', '4'].map(tileJitterOf).map(({ x, y }) => [`${x}px`, `${y}px`])

    expect(nudges).toEqual(expected)
  })

  test("shows each card's trait icons, never its answer or due date", () => {
    const { offer } = mount({ pending_choice: offerOf(2) })
    const [tile] = offer.hand_tiles
    const due = CARDS[1].review.due

    expect(tile.trait_icons).toEqual(['tree-2', 'torch'])
    expect(offer.root.text()).not.toContain(ANSWER)
    expect(offer.root.text()).not.toContain(String(due))
  })

  test('tapping an offered card marks it selected with a Choose button', async () => {
    const { offer } = mount({ pending_choice: offerOf(4, 2, 3) })

    expect(offer.choose.exists()).toBe(false)

    await tapCard(offer, '3')

    expect(selectedIds(offer)).toEqual(['3'])
    expect(offer.choose_button.label.text()).toBe('Choose')
    expect(mockDispatch).not.toHaveBeenCalled()
  })

  test.each([
    ['right', '3', ['4', '2', '3']],
    ['left', '4', ['3', '2', '4']],
    ['middle', '2', ['3', '4', '2']]
  ])('tapping the %s card stacks it on top, nearest cards next', async (_, id, order) => {
    const { offer } = mount({ pending_choice: offerOf(4, 2, 3) })

    await tapCard(offer, id)

    expect(offer.cards.map((card) => card.attributes('data-card-id'))).toEqual(order)
  })

  test.each([['3'], ['4'], ['2']])(
    'after tapping card %s every offered card keeps a tappable strip',
    async (id) => {
      const { offer } = mount({ pending_choice: offerOf(4, 2, 3) })

      await tapCard(offer, id)

      expect(offer.cards.map(hitsOf).every((hits) => hits > 200)).toBe(true)
    }
  )

  test("holds the card area at the study card's size while the offer is open", () => {
    const { offer } = mount({ pending_choice: offerOf(4, 2, 3) })
    const area = offer.root.element.parentElement.getBoundingClientRect()
    const root = getComputedStyle(document.documentElement)
    const full = parseFloat(root.getPropertyValue('--card-w-full'))

    expect(area.height).toBeCloseTo((full * 8) / 7, 0)
  })

  test('offered cards are four fifths of the study card width', () => {
    const { offer } = mount({ pending_choice: offerOf(4, 2) })
    const root = getComputedStyle(document.documentElement)
    const full = parseFloat(root.getPropertyValue('--card-w-full'))

    expect(offer.cards[0].element.getBoundingClientRect().width).toBeCloseTo(full * 0.8, 0)
  })

  test('choosing a card moves no card and shows Choose centred under the offered row', async () => {
    const { offer } = mount({ pending_choice: offerOf(4, 2, 3) })
    const boxOf = (id) => offer.cards[orderOf(offer).indexOf(id)].element.getBoundingClientRect()
    const before = ['4', '2', '3'].map(boxOf)
    const row = offer.root.element.getBoundingClientRect()

    await tapCard(offer, '3')

    const after = ['4', '2', '3'].map(boxOf)
    const choose = offer.choose.element.getBoundingClientRect()

    expect(after.map(({ top, height }) => [top, height])).toEqual(
      before.map(({ top, height }) => [top, height])
    )
    expect(choose.left + choose.width / 2).toBeCloseTo(row.left + row.width / 2, 0)
    expect(
      offer.choose.element.contains(
        document.elementFromPoint(choose.left + choose.width / 2, choose.top + choose.height / 2)
      )
    ).toBe(true)
    expect(offer.choose_button.icon_left.attributes('alt')).toBe('open-hand')
  })

  test('switching the selection leaves Choose where it is', async () => {
    const { offer } = mount({ pending_choice: offerOf(4, 2, 3) })

    await tileOf(offer, '3').trigger('click')
    const shown = offer.choose.element
    const at = shown.getBoundingClientRect()
    const spy = vi.spyOn(gsap, 'fromTo')

    await tileOf(offer, '4').trigger('click')

    expect(offer.choose.element).toBe(shown)
    expect(offer.choose.element.getBoundingClientRect()).toEqual(at)
    expect(spy).not.toHaveBeenCalled()
    spy.mockRestore()
  })

  test.each([
    ['the phone sheet', PHONE_SHEET],
    ['the desktop dialog', DESKTOP_DIALOG]
  ])(
    'in %s Choose sits clear between the lowest a card can reach and the loadout',
    async (_, size) => {
      const { offer, loadout } = mount({ pending_choice: offerOf(4, 2, 3), size })
      const row = offer.root.element.getBoundingClientRect()
      const root = getComputedStyle(document.documentElement)
      const card_w = parseFloat(root.getPropertyValue('--card-w-full')) * 0.8
      const lowest =
        row.top +
        row.height / 2 +
        (card_w * 8) / 7 / 2 +
        36 +
        (card_w * Math.sin((2 * Math.PI) / 180)) / 2

      await tileOf(offer, '3').trigger('click')
      const choose = offer.choose.element.getBoundingClientRect()
      const floor = loadout.root.element.getBoundingClientRect().top

      expect(choose.top - lowest).toBeGreaterThan(0)
      expect(floor - choose.bottom).toBeGreaterThan(0)
      expect(choose.top - lowest).toBeCloseTo(floor - choose.bottom, 0)
    }
  )

  test("shows the offered cards' trait icons larger than the hand tiles", () => {
    const { offer } = mount({ pending_choice: offerOf(2) })
    const [tile] = offer.hand_tiles

    expect(getComputedStyle(tile.traits.element).zoom).toBe('1.4')
  })

  test.each([
    ['shows', false, true],
    ['hides', true, false]
  ])('%s the pending card score with card_away=%s', (_, card_away, visible) => {
    const { card_score } = mount({ card_away, arrival: { card_id: '1', beat: 'swept' } })

    expect(card_score.visible).toBe(visible)
  })

  test('Choose picks the card in front', async () => {
    const { offer } = mount({ pending_choice: offerOf(4, 2, 3) })

    await offer.tiles[1].trigger('click')
    await vi.waitFor(() => expect(offer.choose.exists()).toBe(true))
    await offer.choose.trigger('click')

    await vi.waitFor(() =>
      expect(mockDispatch).toHaveBeenCalledExactlyOnceWith(
        intent({ kind: 'power-up', act: { kind: 'choose', option: '2' } })
      )
    )
  })

  test('a press outside the offered cards cancels the offer', () => {
    mount({ pending_choice: offerOf(4, 2, 3) })

    document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))

    expect(mockDispatch).toHaveBeenCalledExactlyOnceWith(
      intent({ kind: 'power-up', act: { kind: 'dismiss' } })
    )
  })

  test('a press on Choose leaves the offer open', async () => {
    const { offer } = mount({ pending_choice: offerOf(4, 2, 3) })

    await offer.tiles[1].trigger('click')
    await vi.waitFor(() => expect(offer.choose.exists()).toBe(true))
    offer.choose.element.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))

    expect(mockDispatch).not.toHaveBeenCalled()
  })

  test('a press on an offered card or the pouch leaves the offer open', () => {
    const { offer, pouch_list } = mount({
      pouch_open: true,
      pending_choice: offerOf(4, 2, 3)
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
      pending_choice: offerOf(4, 2, 3)
    })
    const [card] = pouch_list.cards

    expect(card.attributes('data-dimmed')).toBe('false')
    expect(card.attributes('data-tap-active')).toBe('true')
    expect(pouch_list.counts[0].attributes('data-active')).toBe('true')

    await card.trigger('click')

    await vi.waitFor(() =>
      expect(mockDispatch).toHaveBeenCalledWith(
        intent({ kind: 'power-up', act: { kind: 'play', key: 'draw_again' } })
      )
    )
  })

  test('sounds one shuffle when the restack is instant under reduced motion', async () => {
    const { offer } = mount({ pending_choice: offerOf(4, 2, 3) })

    await tapCard(offer, '3')

    expect(orderOf(offer)).toEqual(['4', '2', '3'])
    expect(shuffles()).toBe(1)
  })

  test.each([
    ['playing Draw Again sounds its pick', null, ['ui.select']],
    ['re-tapping Draw Again to cancel leaves the sound to the session', offerOf(4, 2, 3), []]
  ])('%s', async (_, pending_choice, roles) => {
    const { pouch_list } = mount({ pouch_open: true, pending_choice })

    await pouch_list.cards[0].trigger('click')

    await vi.waitFor(() => expect(mockDispatch).toHaveBeenCalled())
    expect(sfx.emitSfx.mock.calls.map(([role]) => role)).toEqual(roles)
  })

  test('sounds one tile tick as the offer rises at once under reduced motion', async () => {
    mount()
    const { view } = useStudySessionContext()

    view.pending_choice.value = offerOf(4, 2, 3)
    await nextTick()

    expect(sfx.emitSfx.mock.calls.map(([role]) => role)).toEqual(['hand.tile'])
  })

  test('sounds one tile tick as the offer falls away at once under reduced motion', async () => {
    mount({ pending_choice: offerOf(4, 2, 3) })
    const { view } = useStudySessionContext()

    view.pending_choice.value = null
    await nextTick()

    expect(sfx.emitSfx.mock.calls.map(([role]) => role)).toEqual(['hand.tile'])
  })
})

describe('SessionStudying pouch restack motion', () => {
  beforeEach(() => {
    motion.reduced = false
  })

  test('drops Choose in on the tap, before the cards restack', async () => {
    const { offer } = mount({ pending_choice: offerOf(4, 2, 3) })

    await tileOf(offer, '3').trigger('click')

    expect(offer.choose.exists()).toBe(true)
    expect(orderOf(offer)).toEqual(['3', '2', '4'])
  })

  test('restacks the moved cards at the bottom of their dip and settles them without a snap', async () => {
    const { offer } = mount({ pending_choice: offerOf(4, 2, 3) })
    const rest = riserOf(offer, '4').getBoundingClientRect().top

    gsap.ticker.wake()
    await tileOf(offer, '3').trigger('click')
    const frames = await traceFrames(offer, '4', 500)
    const swap = frames.findIndex((frame) => frame.order === '4,2,3')
    const speeds = frames.slice(1).map((frame, index) => speedBetween(frames[index], frame))
    const last = frames.at(-1)

    expect(frames[swap - 1].top - rest).toBeGreaterThan(12)
    expect(frames[swap].top - rest).toBeGreaterThan(12)
    expect(Math.max(...speeds)).toBeLessThan(8)
    expect(last.top).toBeCloseTo(rest, 1)
    expect(riserOf(offer, '4').style.transform).toBe('')
  })

  test.each([
    [
      'right',
      '3',
      '4,2,3',
      [
        ['4', '2'],
        ['2', '3']
      ]
    ],
    ['middle', '2', '3,4,2', [['4', '2']]]
  ])(
    'tapping the %s card tucks the cards that trade places half way clear before they restack',
    async (_, id, order, neighbours) => {
      const { offer } = mount({ pending_choice: offerOf(4, 2, 3) })
      const at_rest = boxesOf(offer)
      const overlapOf = (boxes, [a, b]) => boxes[a].right - boxes[b].left

      gsap.ticker.wake()
      await tileOf(offer, id).trigger('click')
      const frames = await traceFrames(offer, '4', 500)
      const swap = frames.find((frame) => frame.order === order)
      const shares = neighbours.map(
        (pair) => 1 - overlapOf(swap.boxes, pair) / overlapOf(at_rest, pair)
      )

      expect(Math.min(...shares)).toBeCloseTo(TUCK_SHARE, 1)
    }
  )

  test('darkens and unshadows the other cards once one is selected, easing in rather than snapping', async () => {
    const { offer } = mount({ pending_choice: offerOf(4, 2, 3) })
    const filterOf = (id) => getComputedStyle(tappableOf(offer, id)).filter
    const at_rest = ['4', '2', '3'].map(filterOf)

    await tileOf(offer, '3').trigger('click')
    await new Promise((resolve) => requestAnimationFrame(resolve))
    const dimming = filterTransitionOf(tappableOf(offer, '4'))
    dimming.pause()
    dimming.currentTime = 75
    const easing = filterOf('4')
    dimming.finish()
    await traceFrames(offer, '4', 400)

    expect(at_rest.every((filter) => filter === at_rest[0])).toBe(true)
    expect(at_rest[0]).toMatch(/^brightness\(1\) drop-shadow\(rgb/)
    expect(easing).not.toBe(at_rest[0])
    expect(easing).not.toBe(filterOf('4'))
    expect(filterOf('4')).toBe('brightness(0.8) drop-shadow(oklab(0 0 0 / 0) 3px 3px 0px)')
    expect(filterOf('2')).toBe(filterOf('4'))
    expect(filterOf('3')).toBe(at_rest[0])
    expect(getComputedStyle(tappableOf(offer, '4')).opacity).toBe('1')
  })

  test('sounds one shuffle as the cards restack at the bottom of the dip', async () => {
    const { offer } = mount({ pending_choice: offerOf(4, 2, 3) })

    gsap.ticker.wake()
    await tileOf(offer, '3').trigger('click')
    const frames = await traceFrames(offer, '4', 500)
    const swap = frames.findIndex((frame) => frame.order === '4,2,3')

    expect(frames.slice(0, swap).every((frame) => frame.shuffles === 0)).toBe(true)
    expect(frames[swap].shuffles).toBe(1)
    expect(shuffles()).toBe(1)
  })

  test('sounds no shuffle when the tapped card is already on top', async () => {
    const { offer } = mount({ pending_choice: offerOf(4, 2, 3) })

    gsap.ticker.wake()
    await tileOf(offer, '4').trigger('click')
    await traceFrames(offer, '4', 400)

    expect(shuffles()).toBe(0)
  })

  test('re-tapping during a dip sounds one shuffle, not one per tap', async () => {
    const { offer } = mount({ pending_choice: offerOf(4, 2, 3) })

    gsap.ticker.wake()
    await tileOf(offer, '3').trigger('click')
    await traceFrames(offer, '4', 40)
    await tileOf(offer, '2').trigger('click')
    await traceFrames(offer, '4', 40)
    await tileOf(offer, '3').trigger('click')
    await traceFrames(offer, '4', 500)

    expect(orderOf(offer)).toEqual(['4', '2', '3'])
    expect(shuffles()).toBe(1)
  })

  test('a second tap during the dip wins and leaves no card lowered', async () => {
    const { offer } = mount({ pending_choice: offerOf(4, 2, 3) })

    gsap.ticker.wake()
    await tileOf(offer, '3').trigger('click')
    await traceFrames(offer, '4', 60)
    await tileOf(offer, '2').trigger('click')
    await traceFrames(offer, '4', 500)

    expect(orderOf(offer)).toEqual(['3', '4', '2'])
    expect(selectedIds(offer)).toEqual(['2'])
    expect(
      offer.cards.map((card) => card.element.querySelector('[data-offer-rise]').style.transform)
    ).toEqual(['', '', ''])
  })
})
