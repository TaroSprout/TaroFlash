import '@/styles/main.css'

import { describe, test, expect, afterEach, beforeEach, vi } from 'vite-plus/test'
import { computed, nextTick, reactive, ref, shallowRef } from 'vue'
import { gsap } from 'gsap'
import { FSRS, generatorParameters } from 'ts-fsrs'
import { SessionHand } from '@tests/support/views/study-session/sections/session-hand/session-hand.js'
import { mockSessionContext } from '@tests/helpers/study-session-context-mock'
import { motionStoreStub } from '@tests/fixtures/motion'
import { buildList } from '@tests/helpers/pluck'
import { reviewedCard } from '@tests/helpers/reviewed-card'
import { styledEl } from '@tests/helpers/styled-el'
import { dialogCardLaneKey } from '@/components/layout-kit/dialog-card/dialog-card-lane.ts'
import { measureLaneKeyOffset } from '@/layout-context'

vi.mock(
  '@/views/study-session/composables/study-session-context',
  () => import('@tests/helpers/study-session-context-mock')
)

const motion = vi.hoisted(() => ({ reduced: true }))

vi.mock('@/stores/motion', () => ({
  useMotionStore: () => motionStoreStub({ prefers_reduced_motion: motion.reduced })
}))

const inventory = vi.hoisted(() => ({ store: null }))

vi.mock('@/stores/inventory', () => ({ useInventoryStore: () => inventory.store }))

const mounted = []
const stray = []

beforeEach(() => {
  inventory.store = inventoryStub()
})

afterEach(() => {
  motion.reduced = true
  while (mounted.length > 0) mounted.pop().unmount()
  while (stray.length > 0) stray.pop().remove()
})

function inventoryStub({ loadout = [], pouched = [], full = false } = {}) {
  const store = reactive({
    effectiveLoadout: loadout,
    pouched,
    loadoutFull: full,
    equip: vi.fn((key) => {
      store.effectiveLoadout = [...store.effectiveLoadout, key]
      store.pouched = store.pouched.filter((pouched_key) => pouched_key !== key)
      return true
    }),
    unequip: vi.fn((key) => {
      store.effectiveLoadout = store.effectiveLoadout.filter((equipped) => equipped !== key)
      store.pouched = [...store.pouched, key]
      return true
    })
  })

  return store
}

function laneKeys() {
  const keys = styledEl('position: fixed; top: 40px; right: 10px; width: 44px; height: 100px')
  stray.push(keys)

  return keys
}

function laneOf(end_keys) {
  return { active: computed(() => true), end_keys: shallowRef(end_keys) }
}

const SCHEDULER = new FSRS(generatorParameters())
const NOW = new Date()
const DECKS = [{ id: 1, cover_config: { palette: 'green' } }]
const DESKTOP = { width: 600, height: 700, start: 0, end: 0 }
const DUO = { width: 352, height: 560, start: 14, end: 92 }

function host({ width, height, start, end }) {
  const el = styledEl(
    `display: grid; width: ${width}px; height: ${height}px; --dialog-inset-start: ${start}px; --dialog-inset-end: ${end}px`
  )
  stray.push(el)

  return el
}

function newCard(id) {
  return { id, deck_id: 1 }
}

function knownCard(id) {
  return reviewedCard(NOW, { id, difficulty: 3.6 })
}

function mount({ pouch_open = ref(false), lane, cards = [], frame } = {}) {
  mockSessionContext({
    view: { cards, decks: DECKS, pouch_open },
    decks: { schedulerFor: () => SCHEDULER }
  })

  const provide = lane ? { [dialogCardLaneKey]: lane } : {}
  const wrapper = SessionHand.mount({
    attachTo: frame ? host(frame) : document.body,
    global: { stubs: { transition: false }, provide }
  })
  mounted.push(wrapper)
  return wrapper
}

function effectiveOpacityOf(el, face) {
  const outer = Number(getComputedStyle(el).opacity)

  return outer * Number(getComputedStyle(face).opacity)
}

function rectOf(wrapper) {
  return wrapper.element.getBoundingClientRect()
}

function tileWidthOf(wrapper) {
  return wrapper.tiles[0].root.element.offsetWidth
}

describe('SessionHand tile block', () => {
  test('fills each column top to bottom before starting the next', () => {
    const wrapper = mount({ cards: buildList(9, newCard), frame: DESKTOP })
    const [first, second, third, fourth] = wrapper.tiles.map((tile) => tile.root.element)

    expect(second.offsetLeft).toBe(first.offsetLeft)
    expect(third.offsetLeft).toBe(first.offsetLeft)
    expect(second.offsetTop).toBeGreaterThan(first.offsetTop)
    expect(fourth.offsetLeft).toBeGreaterThan(first.offsetLeft)
    expect(fourth.offsetTop).toBe(first.offsetTop)
  })

  test('sizes three rows of tiles to the lane height', () => {
    const wrapper = mount({ cards: buildList(9, newCard), frame: DESKTOP })
    const lane = rectOf(wrapper.lane)
    const expected = ((lane.height - 16) / 3) * (7 / 8)

    expect(tileWidthOf(wrapper)).toBeCloseTo(expected, 0)
  })

  test('caps the tiles so three columns fit the content width', () => {
    const wrapper = mount({ cards: buildList(9, newCard), frame: { ...DESKTOP, width: 240 } })

    expect(tileWidthOf(wrapper)).toBeCloseTo((240 - 16) / 3, 0)
  })

  test('centres the first three columns in the content width on desktop', () => {
    const wrapper = mount({ cards: buildList(20, newCard), frame: DESKTOP })
    const lane = rectOf(wrapper.lane)
    const block = 3 * tileWidthOf(wrapper) + 16
    const style = getComputedStyle(wrapper.scroller.element)

    expect(lane.width).toBe(DESKTOP.width)
    expect(parseFloat(style.paddingLeft)).toBeCloseTo((DESKTOP.width - block) / 2, 0)
    expect(parseFloat(style.paddingRight)).toBeCloseTo((DESKTOP.width - block) / 2, 0)
  })

  test('bleeds the lane under the dock and centres the block in the column on the Duo', () => {
    const wrapper = mount({ cards: buildList(20, newCard), frame: DUO })
    const lane = rectOf(wrapper.lane)
    const block = 3 * tileWidthOf(wrapper) + 16
    const side = (DUO.width - block) / 2
    const style = getComputedStyle(wrapper.scroller.element)

    expect(lane.width).toBe(DUO.width + DUO.start + DUO.end)
    expect(parseFloat(style.paddingLeft)).toBeCloseTo(DUO.start + side, 0)
    expect(parseFloat(style.paddingRight)).toBeCloseTo(DUO.end + side, 0)
  })

  test('leaves equal space above and below the block', () => {
    const wrapper = mount({ cards: buildList(9, newCard), frame: { ...DESKTOP, width: 240 } })
    const lane = rectOf(wrapper.lane)
    const grid = rectOf(wrapper.grid)

    expect(grid.top - lane.top).toBeCloseTo(lane.bottom - grid.bottom, 0)
    expect(grid.top - lane.top).toBeGreaterThan(0)
  })
})

describe('SessionHand tiles', () => {
  test("shows a reviewed card's recall and difficulty", () => {
    const wrapper = mount({ cards: [knownCard(1)], frame: DESKTOP })
    const [tile] = wrapper.tiles
    const recall = Math.round(SCHEDULER.forgetting_curve(4, 10) * 100)

    expect(tile.recall.text()).toBe(String(recall))
    expect(tile.difficulty.text()).toBe('4')
    expect(tile.new_mark.exists()).toBe(false)
  })

  test('marks a card never reviewed as new', () => {
    const wrapper = mount({ cards: [newCard(1)], frame: DESKTOP })
    const [tile] = wrapper.tiles

    expect(tile.new_mark.text()).toBe('New')
    expect(tile.battery.exists()).toBe(false)
  })

  test('shows the stopwatch on a card due on an earlier day', () => {
    const card = knownCard(1)
    card.review.due = new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate() - 2)
    const [tile] = mount({ cards: [card], frame: DESKTOP }).tiles

    expect(tile.overdue.exists()).toBe(true)
  })

  test('leaves the stopwatch off a card that is not overdue', () => {
    const [tile] = mount({ cards: [knownCard(1)], frame: DESKTOP }).tiles

    expect(tile.overdue.exists()).toBe(false)
  })

  test('shows the battery without a number when the recall cannot be read', () => {
    const card = knownCard(1)
    card.review.last_review = null
    const [tile] = mount({ cards: [card], frame: DESKTOP }).tiles

    expect(tile.battery.exists()).toBe(true)
    expect(tile.recall.exists()).toBe(false)
    expect(tile.difficulty.text()).toBe('4')
  })

  test('colours the stats from the deck cover palette', () => {
    const wrapper = mount({ cards: [knownCard(1)], frame: DESKTOP })

    expect(wrapper.tiles[0].stats.attributes('data-palette')).toBe('green')
  })

  test('tilts each tile the same way after a remount', () => {
    const cards = [knownCard(11), newCard(12)]
    const tiltsOf = (wrapper) =>
      wrapper.tiles.map((tile) => getComputedStyle(tile.root.element).rotate)

    const first = tiltsOf(mount({ cards, frame: DESKTOP }))
    mounted.pop().unmount()
    const second = tiltsOf(mount({ cards, frame: DESKTOP }))

    expect(second).toEqual(first)
    expect(first.every((rotate) => rotate !== 'none')).toBe(true)
  })

  test('hides the tiles from assistive tech', () => {
    const wrapper = mount({ cards: buildList(3, newCard), frame: DESKTOP })

    expect(wrapper.tiles.every((tile) => tile.root.attributes('aria-hidden') === 'true')).toBe(true)
  })
})

describe('SessionHand loadout', () => {
  test('shows three slots, the equipped power-ups first, then empty outlines', () => {
    inventory.store = inventoryStub({ loadout: ['steady_hand'] })
    const { loadout } = mount()

    expect(loadout.slots).toHaveLength(3)
    expect(loadout.slots.map((slot) => slot.attributes('data-key') ?? null)).toEqual([
      'steady_hand',
      null,
      null
    ])
    expect(loadout.empties).toHaveLength(2)
    expect(loadout.empties[0].text()).toBe('Empty slot')
    expect(loadout.root.attributes('aria-label')).toBe('Loadout')
  })

  test('names each filled slot as an unequip button', () => {
    inventory.store = inventoryStub({ loadout: ['steady_hand'] })
    const { loadout } = mount()

    expect(loadout.cards[0].attributes('aria-label')).toBe('Unequip Steady Hand')
  })

  test('tapping a filled slot unequips its power-up', async () => {
    inventory.store = inventoryStub({ loadout: ['steady_hand', 'hot_hand'] })
    const { loadout } = mount()

    await loadout.cards[1].trigger('click')

    expect(inventory.store.unequip).toHaveBeenCalledExactlyOnceWith('hot_hand')
  })

  test('the slots deal in with the hand tiles', () => {
    inventory.store = inventoryStub({ loadout: ['steady_hand'] })
    const { loadout } = mount()

    expect(loadout.slots.every((slot) => slot.attributes('data-deal-slot') === '')).toBe(true)
  })
})

describe('SessionHand pouch list', () => {
  test('stays hidden while the pouch is closed', () => {
    inventory.store = inventoryStub({ pouched: ['beginners_luck'] })
    const { pouch_list } = mount()

    expect(pouch_list.exists).toBe(false)
  })

  test('lists the pouched power-ups as equip buttons when the pouch is open', () => {
    inventory.store = inventoryStub({ pouched: ['beginners_luck', 'hot_hand'] })
    const { pouch_list } = mount({ pouch_open: true })

    expect(pouch_list.root.attributes('aria-label')).toBe('Pouch')
    expect(pouch_list.cards.map((card) => card.attributes('data-key'))).toEqual([
      'beginners_luck',
      'hot_hand'
    ])
    expect(pouch_list.cards[1].attributes('aria-label')).toBe('Equip Hot Hand')
    expect(pouch_list.full.exists()).toBe(false)
  })

  test('tapping a pouched power-up equips it into the next slot', async () => {
    inventory.store = inventoryStub({ pouched: ['beginners_luck', 'hot_hand'] })
    const { pouch_list, loadout } = mount({ pouch_open: true })

    await pouch_list.cards[1].trigger('click')

    expect(inventory.store.equip).toHaveBeenCalledExactlyOnceWith('hot_hand')
    expect(loadout.slots[0].attributes('data-key')).toBe('hot_hand')
    expect(pouch_list.cards.map((card) => card.attributes('data-key'))).toEqual(['beginners_luck'])
  })

  test('dims the pouch and ignores taps once the loadout is full', async () => {
    inventory.store = inventoryStub({
      loadout: ['beginners_luck', 'steady_hand', 'hot_hand'],
      pouched: ['redemption'],
      full: true
    })
    const { pouch_list } = mount({ pouch_open: true })
    const [card] = pouch_list.cards

    await card.trigger('click')

    expect(card.attributes('data-dimmed')).toBe('true')
    expect(card.attributes('aria-disabled')).toBe('true')
    expect(getComputedStyle(pouch_list.faces[0].element).opacity).toBe('0.5')
    expect(pouch_list.full.text()).toBe('Loadout full')
    expect(inventory.store.equip).not.toHaveBeenCalled()
  })

  test('a dimmed card never shows above its dimmed opacity as the pouch opens', async () => {
    motion.reduced = false
    inventory.store = inventoryStub({ pouched: ['redemption'], full: true })
    const pouch_open = ref(false)
    const wrapper = mount({ pouch_open })

    pouch_open.value = true
    await nextTick()

    const { pouch_list } = wrapper
    const card = pouch_list.cards[0].element
    const face = pouch_list.faces[0].element
    const [rise] = gsap.getTweensOf(card)
    const shown = [0, 0.5, 0.99].map((progress) => {
      rise.progress(progress)

      return effectiveOpacityOf(card, face)
    })

    expect(shown.every((opacity) => opacity <= 0.5)).toBe(true)
  })

  test('shows no charge count on the hand page', () => {
    inventory.store = inventoryStub({ pouched: ['hot_hand'] })
    const { pouch_list } = mount({ pouch_open: true })

    expect(pouch_list.counts).toHaveLength(0)
  })
})

describe('SessionHand pouch list beside the lane', () => {
  test('sits under the hand top edge outside the lane', () => {
    inventory.store = inventoryStub({ pouched: ['hot_hand'] })
    const { pouch_list } = mount({ pouch_open: true })

    expect(pouch_list.root.classes()).toEqual(expect.arrayContaining(['pt-1', 'pr-(--dialog-px)']))
    expect(pouch_list.root.element.style.getPropertyValue('--pouch-top')).toBe('')
  })

  test('anchors beside the lane keys while the lane is active', async () => {
    inventory.store = inventoryStub({ pouched: ['hot_hand'] })
    const keys = laneKeys()
    const pouch_open = ref(false)
    const wrapper = mount({ pouch_open, lane: laneOf(keys) })

    pouch_open.value = true
    await nextTick()

    const { pouch_list } = wrapper
    const offset = measureLaneKeyOffset(wrapper.root.element, keys, 8)

    expect(pouch_list.root.classes()).toEqual(
      expect.arrayContaining(['mt-(--pouch-top)', 'mr-(--pouch-end)'])
    )
    expect(pouch_list.root.element.style.getPropertyValue('--pouch-top')).toBe(`${offset.top}px`)
    expect(pouch_list.root.element.style.getPropertyValue('--pouch-end')).toBe(`${offset.end}px`)
  })

  test('follows the lane keys after the rail finishes moving', async () => {
    inventory.store = inventoryStub({ pouched: ['hot_hand'] })
    const keys = laneKeys()
    const rail = document.createElement('div')
    rail.append(keys)
    document.body.append(rail)
    stray.push(rail)
    const pouch_open = ref(false)
    const wrapper = mount({ pouch_open, lane: laneOf(keys) })

    pouch_open.value = true
    await nextTick()

    keys.style.top = '90px'
    rail.dispatchEvent(new Event('transitionend'))
    await nextTick()

    const { pouch_list } = wrapper
    const offset = measureLaneKeyOffset(wrapper.root.element, keys, 8)

    expect(pouch_list.root.element.style.getPropertyValue('--pouch-top')).toBe(`${offset.top}px`)
  })
})
