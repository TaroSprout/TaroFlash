import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { effectScope, nextTick, ref } from 'vue'

const { motion_store, shop, bumps } = await vi.hoisted(async () => {
  const { reactive } = await import('vue')
  const { createEventHook } = await import('@/utils/event-hook')

  return {
    motion_store: { quiet: false },
    shop: {
      owned: reactive({ redemption: 0, hot_hand: 0 }),
      events: { purchased: createEventHook() }
    },
    bumps: []
  }
})

const { idleTimeline } = await vi.hoisted(async () => {
  const { gsap } = await import('gsap')

  function idleTimeline() {
    const timeline = gsap.timeline({ paused: true })

    vi.spyOn(timeline, 'kill')

    return timeline
  }

  return { idleTimeline }
})

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motion_store }))

vi.mock('@/stores/inventory', () => ({
  useInventoryStore: () => ({ ownedCountOf: (key) => shop.owned[key] })
}))

vi.mock('@/stores/shop', () => ({ shopEvents: shop.events }))

vi.mock('@/utils/animations/count-bump', () => ({
  bumpCount: vi.fn((el, onPeak) => {
    const timeline = idleTimeline()
    bumps.push({ el, onPeak, timeline })
    return timeline
  })
}))

import { bumpCount } from '@/utils/animations/count-bump'
import { useOwnedCount } from '@/views/shop/composables/use-owned-count'

const REDEMPTION = { key: 'redemption', cost: 5 }
const HOT_HAND = { key: 'hot_hand', cost: 8 }

let scope

function setup(item_key = 'redemption') {
  const key = ref(item_key)
  const el = document.createElement('div')

  scope = effectScope()
  const shown = scope.run(() => useOwnedCount({ item_key: () => key.value, target: () => el }))

  return { key, el, shown }
}

async function buy(item) {
  const from = shop.owned[item.key]
  shop.owned[item.key] += 1
  await shop.events.purchased.emit({
    item,
    balance: { from: 50, to: 50 - item.cost },
    owned: { from, to: shop.owned[item.key] }
  })
}

beforeEach(() => {
  motion_store.quiet = false
  shop.owned.redemption = 2
  shop.owned.hot_hand = 0
  bumps.length = 0
  bumpCount.mockClear()
})

afterEach(() => {
  scope?.stop()
})

describe('useOwnedCount', () => {
  test('shows the store count', () => {
    expect(setup().shown.value).toBe(2)
  })

  test('buying the item bumps the element and swaps to the new count at the peak', async () => {
    const { el, shown } = setup()

    await buy(REDEMPTION)

    expect(bumpCount).toHaveBeenCalledExactlyOnceWith(el, expect.any(Function))
    expect(shown.value).toBe(2)

    bumps[0].onPeak()
    expect(shown.value).toBe(3)
  })

  test('buying another item leaves the count still', async () => {
    const { shown } = setup()

    await buy(HOT_HAND)

    expect(bumpCount).not.toHaveBeenCalled()
    expect(shown.value).toBe(2)
  })

  test('a store change without a purchase shows at once', async () => {
    const { shown } = setup()

    shop.owned.redemption = 5
    await nextTick()

    expect(bumpCount).not.toHaveBeenCalled()
    expect(shown.value).toBe(5)
  })

  test('a quiet motion setting shows the new count at once', async () => {
    motion_store.quiet = true
    const { shown } = setup()

    await buy(REDEMPTION)

    expect(bumpCount).not.toHaveBeenCalled()
    expect(shown.value).toBe(3)
  })

  test('a repeat buy restarts the bump and lands on the latest count', async () => {
    const { shown } = setup()

    await buy(REDEMPTION)
    await buy(REDEMPTION)

    expect(bumps[0].timeline.kill).toHaveBeenCalled()
    expect(shown.value).toBe(3)

    bumps[1].onPeak()
    expect(shown.value).toBe(4)
  })

  test('switching items mid-bump shows the new item count', async () => {
    const { key, shown } = setup()

    await buy(REDEMPTION)
    key.value = 'hot_hand'

    expect(shown.value).toBe(0)
  })

  test('stops listening once its scope is disposed', async () => {
    setup()
    scope.stop()

    await buy(REDEMPTION)

    expect(bumpCount).not.toHaveBeenCalled()
  })
})
