import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { enableAutoUnmount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { ShopDetail } from '@tests/support/views/shop/sections/shop-detail/shop-detail'
import { SHOP_CATALOG } from '@/views/shop/catalog'
import { tiltCard, untiltCard } from '@/utils/animations/card-tilt'
import { bumpCount } from '@/utils/animations/count-bump'
import { flipEnter, flipLeave } from '@/utils/animations/flip'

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
vi.mock('@/utils/animations/flip', () => ({ flipEnter: vi.fn(), flipLeave: vi.fn() }))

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

const [REDEMPTION, HOT_HAND] = SHOP_CATALOG

function mountDetail(item = REDEMPTION) {
  return ShopDetail.mount({ props: { item }, stubs: { UiIcon: true } })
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
  flipEnter.mockClear()
  flipLeave.mockClear()
})

describe('ShopDetail', () => {
  describe('tilting the card', () => {
    test('the card tilts toward the pointer', async () => {
      const detail = mountDetail()

      await detail.frame.trigger('pointermove')

      expect(tiltCard).toHaveBeenCalledExactlyOnceWith(
        detail.tilt.element,
        expect.any(Number),
        expect.any(Number)
      )
    })

    test('the card settles when the pointer leaves', async () => {
      const detail = mountDetail()
      const frame = detail.frame

      await frame.trigger('pointermove')
      await frame.trigger('pointerleave')

      expect(untiltCard).toHaveBeenCalledExactlyOnceWith(detail.tilt.element)
    })

    test('a quiet motion setting never tilts', async () => {
      motion_store.quiet = true
      const detail = mountDetail()

      await detail.frame.trigger('pointermove')

      expect(tiltCard).not.toHaveBeenCalled()
    })
  })

  test.each([
    ['redemption', REDEMPTION, 'teal', 'horizon'],
    ['hot_hand', HOT_HAND, 'pink', 'chevron-field']
  ])('shows %s on its power-up card', (_, item, palette, division) => {
    const card = mountDetail(item).powerup_card.face

    expect(card.attributes('data-ink')).toBe(palette)
    expect(card.attributes('data-division')).toBe(division)
  })

  test('paints the item icon on the card', () => {
    const detail = mountDetail()

    expect(detail.card_icons.map((icon) => icon.props('src'))).toEqual(['stopwatch'])
  })

  test('shows the item name and description', () => {
    const detail = mountDetail()

    expect(detail.name.text()).toBe('Redemption')
    expect(detail.description.text()).toBe(
      'Raises Fortune by +0.1 each time you pass an overdue card.'
    )
  })

  test('shows the Fortune an item raises in a purple pill with the Fortune icon', () => {
    const detail = mountDetail()

    expect(detail.fortune_label.text()).toBe('+0.1')
    expect(detail.fortune_icon.props('src')).toBe('fortune')
    expect(detail.fortune_mark.attributes('data-variant')).toBe('pill')
    expect(detail.fortune_mark.attributes('data-palette')).toBe('purple')
  })

  test('marks Fortune in purple ink with the Fortune icon when the description names no amount', () => {
    const detail = mountDetail(HOT_HAND)

    expect(detail.description.text()).toBe(
      'After several passes in a row, each later pass raises Fortune. Resets on fail.'
    )
    expect(detail.fortune_label.text()).toBe('Fortune')
    expect(detail.fortune_icon.props('src')).toBe('fortune')
    expect(detail.fortune_mark.attributes('data-variant')).toBe('ink')
    expect(detail.fortune_mark.attributes('data-palette')).toBe('purple')
  })

  test.each([
    [
      'beginners_luck',
      'learning card',
      'star',
      'Raises Fortune by +0.1 each time you pass a learning card.'
    ],
    ['steady_hand', 'mature card', 'tree-2', 'Pass a mature card to add +0.1 Fortune.'],
    [
      'grit',
      'tough card',
      'torch',
      'Your next pass raises Fortune by +0.1 for every tough card failed before it, up to 5.'
    ],
    ['long_shot', 'Tough cards', 'torch', 'Tough cards score 1.5× points when you pass them.'],
    [
      'redemption',
      'overdue card',
      'stopwatch',
      'Raises Fortune by +0.1 each time you pass an overdue card.'
    ]
  ])('marks the card trait %s mentions with its icon', (key, label, icon, sentence) => {
    const detail = mountDetail(SHOP_CATALOG.find((item) => item.key === key))
    const [mark, ...others] = detail.trait_marks

    expect(others).toEqual([])
    expect(mark.root.element.tagName).toBe('STRONG')
    expect(mark.label.text()).toBe(label)
    expect(mark.icon.props('src')).toBe(icon)
    expect(mark.label.element.previousElementSibling).toBe(mark.icon.element)
    expect(detail.description.text()).toBe(sentence)
  })

  test('marks no card trait when the description mentions none', () => {
    const detail = mountDetail(HOT_HAND)

    expect(detail.trait_marks).toEqual([])
  })

  test('shows how many of the item the member owns beside its name', () => {
    inventoryStore.ownedCountOf.mockReturnValue(4)

    const title = mountDetail().in_title

    expect(inventoryStore.ownedCountOf).toHaveBeenCalledWith(REDEMPTION.key)
    expect(title.name.text()).toBe('Redemption')
    expect(title.owned_count.text()).toBe('×4')
    expect(title.owned_icon.props('src')).toBe('pouch')
  })

  test('bumps the owned count when the member buys the shown item', async () => {
    shop.owned.value = 1
    inventoryStore.ownedCountOf.mockImplementation(() => shop.owned.value)
    const detail = mountDetail()

    shop.owned.value = 2
    await shop.events.purchased.emit({
      item: REDEMPTION,
      balance: { from: 50, to: 50 - REDEMPTION.cost },
      owned: { from: 1, to: 2 }
    })
    shop.peaks[0]()
    await nextTick()

    expect(bumpCount).toHaveBeenCalledExactlyOnceWith(detail.owned.element, expect.any(Function))
    expect(detail.owned_count.text()).toBe('×2')
  })

  test('switching items flips the old card out and the new card in', async () => {
    const detail = ShopDetail.mount({ props: { item: REDEMPTION }, stubs: { transition: false } })
    const old_card = detail.card.element

    await detail.setProps({ item: HOT_HAND })
    expect(flipLeave).toHaveBeenCalledExactlyOnceWith(old_card, 'y', expect.any(Function))

    const [, , leaveDone] = flipLeave.mock.calls[0]
    leaveDone()
    await nextTick()

    expect(flipEnter).toHaveBeenCalledExactlyOnceWith(
      detail.card.element,
      'y',
      expect.any(Function)
    )
  })

  test('opening the detail does not flip the card', () => {
    ShopDetail.mount({ props: { item: REDEMPTION }, stubs: { transition: false } })

    expect(flipEnter).not.toHaveBeenCalled()
  })

  test('switching items shows the new item count without a bump', async () => {
    inventoryStore.ownedCountOf.mockImplementation((key) => (key === HOT_HAND.key ? 3 : 1))
    const detail = mountDetail()

    await detail.setProps({ item: HOT_HAND })

    expect(bumpCount).not.toHaveBeenCalled()
    expect(detail.owned_count.text()).toBe('×3')
  })

  test('keeps the owned count off the tilting card', () => {
    const tilt = mountDetail().in_tilt

    expect(tilt.owned.exists()).toBe(false)
  })

  test('the buy button carries the price', () => {
    const button = mountDetail(HOT_HAND).buy_button

    expect(button.attr('data-palette')).toBe('yellow')
    expect(button.badge.exists()).toBe(true)
    expect(button.price.amount.text()).toBe(String(HOT_HAND.cost))
  })
})
