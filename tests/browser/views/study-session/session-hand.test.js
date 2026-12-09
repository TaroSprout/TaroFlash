import '@/styles/main.css'

import { describe, test, expect, afterEach, beforeEach, vi } from 'vite-plus/test'
import { computed, nextTick, reactive, ref, shallowRef } from 'vue'
import { SessionHand } from '@tests/support/views/study-session/sections/session-hand/session-hand.js'
import { mockSessionContext } from '@tests/helpers/study-session-context-mock'
import { motionStoreStub } from '@tests/fixtures/motion'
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
  const keys = document.createElement('div')
  keys.style.cssText = 'position: fixed; top: 40px; right: 10px; width: 44px; height: 100px'
  document.body.append(keys)
  stray.push(keys)

  return keys
}

function laneOf(end_keys) {
  return { active: computed(() => true), end_keys: shallowRef(end_keys) }
}

function mount({ pouch_open = ref(false), lane } = {}) {
  mockSessionContext({ view: { cards: [], decks: [], pouch_open } })

  const provide = lane ? { [dialogCardLaneKey]: lane } : {}
  const wrapper = SessionHand.mount({
    attachTo: document.body,
    global: { stubs: { transition: false }, provide }
  })
  mounted.push(wrapper)
  return wrapper
}

describe('SessionHand grid', () => {
  test('keeps three columns on a narrow hand', () => {
    const wrapper = mount()
    wrapper.root.element.style.width = '320px'

    expect(wrapper.grid.classes()).toContain('grid-cols-3')
    expect(getComputedStyle(wrapper.grid.element).gridTemplateColumns.split(' ')).toHaveLength(3)
  })

  test('narrows the gutter while the dialog lane is active', () => {
    const { grid } = mount({ lane: laneOf(laneKeys()) })
    const style = getComputedStyle(grid.element)

    expect([style.paddingLeft, style.paddingRight]).toEqual(['14px', '14px'])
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
    expect(getComputedStyle(card.element).opacity).toBe('0.5')
    expect(pouch_list.full.text()).toBe('Loadout full')
    expect(inventory.store.equip).not.toHaveBeenCalled()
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
