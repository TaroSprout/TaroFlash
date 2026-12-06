import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { effectScope, nextTick } from 'vue'

const { motion_store, paperclips, shop_events, motions } = await vi.hoisted(async () => {
  const { reactive } = await import('vue')
  const { createEventHook } = await import('@/utils/event-hook')

  return {
    motion_store: { quiet: false },
    paperclips: reactive({ balance: undefined }),
    shop_events: { purchased: createEventHook() },
    motions: { countdowns: [], dips: [], drifts: [] }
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
vi.mock('@/stores/paperclips', () => ({ usePaperclipStore: () => paperclips }))
vi.mock('@/stores/shop', () => ({ shopEvents: shop_events }))

function fakeAnimation() {
  const animation = idleTimeline()

  return animation
}

vi.mock('@/utils/animations/balance-spend', () => ({
  countDown: vi.fn((from, to, onStep) => {
    const animation = fakeAnimation()
    motions.countdowns.push({ from, to, onStep, animation })
    return animation
  }),
  dipPill: vi.fn(() => {
    const animation = fakeAnimation()
    motions.dips.push(animation)
    return animation
  }),
  driftFloater: vi.fn(() => {
    const animation = fakeAnimation()
    motions.drifts.push(animation)
    return animation
  })
}))

import { countDown, dipPill, driftFloater } from '@/utils/animations/balance-spend'
import { useBalanceSpend } from '@/views/shop/composables/use-balance-spend'

const REDEMPTION = { key: 'redemption', cost: 5 }

let scope

function setup(balance) {
  paperclips.balance = balance
  const pill = document.createElement('div')
  const floater = document.createElement('div')

  scope = effectScope()
  const spend = scope.run(() => useBalanceSpend({ pill: () => pill, floater: () => floater }))

  return { ...spend, pill, floater }
}

async function buy(item) {
  const from = paperclips.balance
  paperclips.balance -= item.cost
  await shop_events.purchased.emit({
    item,
    balance: { from, to: paperclips.balance },
    owned: { from: 0, to: 1 }
  })
}

beforeEach(() => {
  motion_store.quiet = false
  motions.countdowns.length = 0
  motions.dips.length = 0
  motions.drifts.length = 0
  vi.clearAllMocks()
})

afterEach(() => {
  scope?.stop()
})

describe('useBalanceSpend', () => {
  test('shows the store balance', () => {
    expect(setup(50).shown.value).toBe(50)
  })

  test('a purchase counts down, dips the pill and floats the item cost', async () => {
    const { shown, spent, pill, floater } = setup(50)

    await buy(REDEMPTION)

    expect(countDown).toHaveBeenCalledExactlyOnceWith(50, 45, expect.any(Function))
    expect(dipPill).toHaveBeenCalledExactlyOnceWith(pill)
    expect(driftFloater).toHaveBeenCalledExactlyOnceWith(floater)
    expect(spent.value).toBe(REDEMPTION.cost)
    expect(shown.value).toBe(50)

    motions.countdowns[0].onStep(47)
    expect(shown.value).toBe(47)
  })

  test('a balance change no purchase caused shows at once', async () => {
    const { shown } = setup(50)

    paperclips.balance = 30
    await nextTick()

    expect(countDown).not.toHaveBeenCalled()
    expect(shown.value).toBe(30)
  })

  test('a quiet motion setting shows the new balance at once', async () => {
    motion_store.quiet = true
    const { shown } = setup(50)

    await buy(REDEMPTION)

    expect(countDown).not.toHaveBeenCalled()
    expect(driftFloater).not.toHaveBeenCalled()
    expect(shown.value).toBe(45)
  })

  test('a repeat purchase restarts from the number on show', async () => {
    const { spent } = setup(50)

    await buy(REDEMPTION)
    motions.countdowns[0].onStep(48)
    await buy(REDEMPTION)

    expect(motions.countdowns[0].animation.kill).toHaveBeenCalled()
    expect(motions.dips[0].kill).toHaveBeenCalled()
    expect(motions.drifts[0].kill).toHaveBeenCalled()
    expect(countDown).toHaveBeenLastCalledWith(48, 40, expect.any(Function))
    expect(spent.value).toBe(REDEMPTION.cost)
  })

  test('stops listening once its scope is disposed', async () => {
    setup(50)
    scope.stop()

    await buy(REDEMPTION)

    expect(countDown).not.toHaveBeenCalled()
  })
})
