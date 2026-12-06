import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { config, enableAutoUnmount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { ShopBalance } from '@tests/support/views/shop/sections/shop-balance/shop-balance'
import { SHOP_CATALOG } from '@/views/shop/catalog'
import { countDown, dipPill, driftFloater } from '@/utils/animations/balance-spend'

const { paperclipStore, shopEvents } = await vi.hoisted(async () => {
  const { reactive } = await import('vue')
  const { createEventHook } = await import('@/utils/event-hook')

  return {
    paperclipStore: reactive({ balance: undefined }),
    shopEvents: { purchased: createEventHook() }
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

vi.mock('@/stores/paperclips', () => ({ usePaperclipStore: () => paperclipStore }))

vi.mock('@/stores/shop', () => ({ shopEvents }))

vi.mock('@/utils/animations/balance-spend', () => {
  function fakeAnimation() {
    const animation = idleTimeline()

    return animation
  }

  return {
    countDown: vi.fn((_from, to, onStep) => {
      onStep(to)
      return fakeAnimation()
    }),
    dipPill: vi.fn(() => fakeAnimation()),
    driftFloater: vi.fn(() => fakeAnimation())
  }
})

enableAutoUnmount(afterEach)

const [REDEMPTION] = SHOP_CATALOG

function translate(key, params) {
  const [i18n] = config.global.plugins

  return i18n.global.t(key, params)
}

beforeEach(() => {
  paperclipStore.balance = undefined
  vi.clearAllMocks()
})

describe('ShopBalance', () => {
  test('shows the loaded balance on a pill', () => {
    paperclipStore.balance = 50

    const pill = ShopBalance.mount().pill

    expect(pill.attr('data-pill')).toBe('true')
    expect(pill.amount.text()).toBe('50')
  })

  test('shows a skeleton until the balance loads', () => {
    const balance = ShopBalance.mount()

    expect(balance.pill.skeleton.exists()).toBe(true)
    expect(balance.pill.amount.exists()).toBe(false)
  })

  test('swaps the skeleton for the amount once the balance arrives, without a countdown', async () => {
    const balance = ShopBalance.mount()

    paperclipStore.balance = 12
    await nextTick()

    expect(balance.pill.amount.text()).toBe('12')
    expect(countDown).not.toHaveBeenCalled()
  })

  test('a purchase counts the pill down, dips it and floats the spend beneath it', async () => {
    paperclipStore.balance = 50
    const balance = ShopBalance.mount()

    paperclipStore.balance = 50 - REDEMPTION.cost
    await shopEvents.purchased.emit({
      item: REDEMPTION,
      balance: { from: 50, to: 50 - REDEMPTION.cost },
      owned: { from: 0, to: 1 }
    })
    await nextTick()

    const pill = balance.pill
    const floater = balance.floater

    expect(countDown).toHaveBeenCalledExactlyOnceWith(
      50,
      50 - REDEMPTION.cost,
      expect.any(Function)
    )
    expect(dipPill).toHaveBeenCalledExactlyOnceWith(pill.root.element)
    expect(driftFloater).toHaveBeenCalledExactlyOnceWith(floater.element)
    expect(pill.amount.text()).toBe(String(50 - REDEMPTION.cost))
    expect(floater.text()).toBe(translate('shop.balance.spent-label', { amount: REDEMPTION.cost }))
  })

  test('hides the floater from assistive tech', () => {
    paperclipStore.balance = 50

    const floater = ShopBalance.mount().floater

    expect(floater.attributes('aria-hidden')).toBe('true')
  })

  test('a balance change no purchase caused shows without a countdown', async () => {
    paperclipStore.balance = 50
    const balance = ShopBalance.mount()

    paperclipStore.balance = 40
    await nextTick()

    expect(countDown).not.toHaveBeenCalled()
    expect(driftFloater).not.toHaveBeenCalled()
    expect(balance.pill.amount.text()).toBe('40')
  })
})
