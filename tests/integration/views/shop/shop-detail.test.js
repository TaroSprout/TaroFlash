import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { testidEl } from '@tests/helpers/testid-el'
import UiIcon from '@/components/ui-kit/icon.vue'
import ShopDetail from '@/views/shop/shop-detail.vue'
import { SHOP_CATALOG } from '@/views/shop/catalog'
import { tiltCard, untiltCard } from '@/utils/animations/card-tilt'
import { bumpCount } from '@/utils/animations/count-bump'

const motion_store = vi.hoisted(() => ({ quiet: false }))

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
vi.mock('@/utils/animations/card-tilt', () => ({ tiltCard: vi.fn(), untiltCard: vi.fn() }))

const shopStore = vi.hoisted(() => ({
  canAfford: vi.fn(() => true),
  canBuy: vi.fn(() => true),
  buy: vi.fn()
}))

const inventoryStore = vi.hoisted(() => ({ ownedCountOf: vi.fn(() => 0) }))

vi.mock('@/stores/inventory', () => ({ useInventoryStore: () => inventoryStore }))

vi.mock('@/stores/shop', () => ({ useShopStore: () => shopStore, shopEvents: shop.events }))

const { shop } = await vi.hoisted(async () => {
  const { ref } = await import('vue')
  const { createEventHook } = await import('@/utils/event-hook')

  return { shop: { owned: ref(0), events: { purchased: createEventHook() }, peaks: [] } }
})

vi.mock('@/utils/animations/count-bump', () => ({
  bumpCount: vi.fn((_el, onPeak) => {
    shop.peaks.push(onPeak)

    const timeline = idleTimeline()

    return timeline
  })
}))

const [REPRIEVE, ASCENDANT] = SHOP_CATALOG

function mountDetail(item = REPRIEVE) {
  return mount(ShopDetail, { props: { item } })
}

enableAutoUnmount(afterEach)

beforeEach(() => {
  motion_store.quiet = false
  inventoryStore.ownedCountOf.mockReset().mockReturnValue(0)
  shop.owned.value = 0
  shop.peaks.length = 0
  bumpCount.mockClear()
  tiltCard.mockClear()
  untiltCard.mockClear()
})

describe('ShopDetail', () => {
  describe('tilting the card', () => {
    test('the card tilts toward the pointer', async () => {
      const wrapper = mountDetail()

      await testidEl(wrapper, 'shop-detail__frame').trigger('pointermove')

      expect(tiltCard).toHaveBeenCalledExactlyOnceWith(
        testidEl(wrapper, 'shop-detail__tilt').element,
        expect.any(Number),
        expect.any(Number)
      )
    })

    test('the card settles when the pointer leaves', async () => {
      const wrapper = mountDetail()
      const frame = testidEl(wrapper, 'shop-detail__frame')

      await frame.trigger('pointermove')
      await frame.trigger('pointerleave')

      expect(untiltCard).toHaveBeenCalledExactlyOnceWith(
        testidEl(wrapper, 'shop-detail__tilt').element
      )
    })

    test('a quiet motion setting never tilts', async () => {
      motion_store.quiet = true
      const wrapper = mountDetail()

      await testidEl(wrapper, 'shop-detail__frame').trigger('pointermove')

      expect(tiltCard).not.toHaveBeenCalled()
    })
  })

  test.each([
    ['reprieve', REPRIEVE, 'teal'],
    ['ascendant', ASCENDANT, 'pink']
  ])('shows %s on a foil card in its palette', (_, item, palette) => {
    const card = testidEl(mountDetail(item), 'shop-detail__card')

    expect(card.attributes('data-palette')).toBe(palette)
    expect(card.attributes('data-finish')).toBe('foil')
  })

  test('names the card after the item', () => {
    const card = testidEl(mountDetail(), 'shop-detail__card')

    expect(card.attributes('aria-label')).toBe('Reprieve')
  })

  test('renders the item icon as the card medal', () => {
    const medal = testidEl(mountDetail(), 'reward-card__medal')

    expect(medal.findComponent(UiIcon).props('src')).toBe('stopwatch')
  })

  test('leaves the card corners empty', () => {
    const wrapper = mountDetail()

    expect(testidEl(wrapper, 'reward-card__index-top').text()).toBe('')
    expect(testidEl(wrapper, 'reward-card__index-bottom').text()).toBe('')
  })

  test('shows the item name and description', () => {
    const wrapper = mountDetail()

    expect(testidEl(wrapper, 'shop-detail__name').text()).toBe('Reprieve')
    expect(testidEl(wrapper, 'shop-detail__description').text()).toBe(
      'Earn a clip for every card you barely remember. Up to 2.'
    )
  })

  test('shows how many of the item the member owns beside its name', () => {
    inventoryStore.ownedCountOf.mockReturnValue(4)

    const title = testidEl(mountDetail(), 'shop-detail__title')

    expect(inventoryStore.ownedCountOf).toHaveBeenCalledWith(REPRIEVE.key)
    expect(testidEl(title, 'shop-detail__name').text()).toBe('Reprieve')
    expect(testidEl(title, 'shop-detail__owned-count').text()).toBe('×4')
    expect(testidEl(title, 'shop-detail__owned').findComponent(UiIcon).props('src')).toBe('pouch')
  })

  test('bumps the owned count when the member buys the shown item', async () => {
    shop.owned.value = 1
    inventoryStore.ownedCountOf.mockImplementation(() => shop.owned.value)
    const wrapper = mountDetail()

    shop.owned.value = 2
    await shop.events.purchased.emit({
      item: REPRIEVE,
      balance: { from: 50, to: 50 - REPRIEVE.cost },
      owned: { from: 1, to: 2 }
    })
    shop.peaks[0]()
    await nextTick()

    expect(bumpCount).toHaveBeenCalledExactlyOnceWith(
      testidEl(wrapper, 'shop-detail__owned').element,
      expect.any(Function)
    )
    expect(testidEl(wrapper, 'shop-detail__owned-count').text()).toBe('×2')
  })

  test('switching items shows the new item count without a bump', async () => {
    inventoryStore.ownedCountOf.mockImplementation((key) => (key === ASCENDANT.key ? 3 : 1))
    const wrapper = mountDetail()

    await wrapper.setProps({ item: ASCENDANT })

    expect(bumpCount).not.toHaveBeenCalled()
    expect(testidEl(wrapper, 'shop-detail__owned-count').text()).toBe('×3')
  })

  test('keeps the owned count off the tilting card', () => {
    const tilt = testidEl(mountDetail(), 'shop-detail__tilt')

    expect(testidEl(tilt, 'shop-detail__owned').exists()).toBe(false)
  })

  test('the buy button carries the price', () => {
    const button = testidEl(mountDetail(ASCENDANT), 'shop-buy-button')

    expect(button.attributes('data-palette')).toBe('yellow')
    expect(testidEl(button, 'ui-kit-button__badge').exists()).toBe(true)
    expect(testidEl(button, 'ui-kit-paperclips__amount').text()).toBe(String(ASCENDANT.cost))
  })
})
