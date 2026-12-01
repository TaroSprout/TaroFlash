import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { config, enableAutoUnmount, mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { testidEl } from '@tests/helpers/testid-el'
import ShopBalance from '@/views/shop/shop-balance.vue'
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

const [REPRIEVE] = SHOP_CATALOG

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

    const pill = testidEl(mount(ShopBalance), 'shop-balance__pill')

    expect(pill.attributes('data-pill')).toBe('true')
    expect(testidEl(pill, 'ui-kit-paperclips__amount').text()).toBe('50')
  })

  test('shows a skeleton until the balance loads', () => {
    const wrapper = mount(ShopBalance)

    expect(testidEl(wrapper, 'ui-kit-paperclips__skeleton').exists()).toBe(true)
    expect(testidEl(wrapper, 'ui-kit-paperclips__amount').exists()).toBe(false)
  })

  test('swaps the skeleton for the amount once the balance arrives, without a countdown', async () => {
    const wrapper = mount(ShopBalance)

    paperclipStore.balance = 12
    await nextTick()

    expect(testidEl(wrapper, 'ui-kit-paperclips__amount').text()).toBe('12')
    expect(countDown).not.toHaveBeenCalled()
  })

  test('a purchase counts the pill down, dips it and floats the spend beneath it', async () => {
    paperclipStore.balance = 50
    const wrapper = mount(ShopBalance)

    paperclipStore.balance = 50 - REPRIEVE.cost
    await shopEvents.purchased.emit({
      item: REPRIEVE,
      balance: { from: 50, to: 50 - REPRIEVE.cost },
      owned: { from: 0, to: 1 }
    })
    await nextTick()

    const pill = testidEl(wrapper, 'shop-balance__pill')
    const floater = testidEl(wrapper, 'shop-balance__floater')

    expect(countDown).toHaveBeenCalledExactlyOnceWith(50, 50 - REPRIEVE.cost, expect.any(Function))
    expect(dipPill).toHaveBeenCalledExactlyOnceWith(pill.element)
    expect(driftFloater).toHaveBeenCalledExactlyOnceWith(floater.element)
    expect(testidEl(pill, 'ui-kit-paperclips__amount').text()).toBe(String(50 - REPRIEVE.cost))
    expect(floater.text()).toBe(translate('shop.balance.spent-label', { amount: REPRIEVE.cost }))
  })

  test('hides the floater from assistive tech', () => {
    paperclipStore.balance = 50

    const floater = testidEl(mount(ShopBalance), 'shop-balance__floater')

    expect(floater.attributes('aria-hidden')).toBe('true')
  })

  test('a balance change no purchase caused shows without a countdown', async () => {
    paperclipStore.balance = 50
    const wrapper = mount(ShopBalance)

    paperclipStore.balance = 40
    await nextTick()

    expect(countDown).not.toHaveBeenCalled()
    expect(driftFloater).not.toHaveBeenCalled()
    expect(testidEl(wrapper, 'ui-kit-paperclips__amount').text()).toBe('40')
  })
})
