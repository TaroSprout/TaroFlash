import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { enableAutoUnmount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { ShopItemRow } from '@tests/support/views/shop/sections/shop-item-row/shop-item-row'
import { bumpCount } from '@/utils/animations/count-bump'
import { SHOP_CATALOG } from '@/views/shop/catalog'

const fine_pointer = vi.hoisted(() => ({ value: false }))

const { idleTimeline } = await vi.hoisted(async () => {
  const { gsap } = await import('gsap')

  function idleTimeline() {
    const timeline = gsap.timeline({ paused: true })

    vi.spyOn(timeline, 'kill')

    return timeline
  }

  return { idleTimeline }
})

vi.mock('@/platform/media-query', () => ({
  useMediaQuery: () => fine_pointer,
  useMatchMedia: () => fine_pointer
}))

const inventoryStore = vi.hoisted(() => ({ ownedCountOf: vi.fn(() => 0) }))

vi.mock('@/stores/inventory', () => ({ useInventoryStore: () => inventoryStore }))

vi.mock('@/stores/shop', () => ({ shopEvents: shop.events }))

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

function mountRow(props = {}) {
  return ShopItemRow.mount({ props: { item: REDEMPTION, active: false, ...props } })
}

enableAutoUnmount(afterEach)

beforeEach(() => {
  fine_pointer.value = false
  inventoryStore.ownedCountOf.mockReset().mockReturnValue(0)
  shop.owned.value = 0
  shop.peaks.length = 0
  bumpCount.mockClear()
})

describe('ShopItemRow', () => {
  test('shows the item name, owned count and price', () => {
    const row = mountRow()

    expect(row.name.text()).toBe('Redemption')
    expect(row.medal.owned.text()).toBe('×0')
    expect(row.price.amount.text()).toBe(String(REDEMPTION.cost))
  })

  test('shows how many of the item the member owns', () => {
    inventoryStore.ownedCountOf.mockReturnValue(3)

    const row = mountRow()

    expect(inventoryStore.ownedCountOf).toHaveBeenCalledWith(REDEMPTION.key)
    expect(row.medal.owned.text()).toBe('×3')
  })

  test('pins the owned count to the medal on the yellow palette', () => {
    const row = mountRow()

    expect(row.medal.owned.attributes('data-palette')).toBe('yellow')
  })

  test.each([true, false])('the owned chip follows the row selected state (%s)', (active) => {
    const chip = mountRow({ active }).medal.owned

    expect(chip.attributes('data-active')).toBe(String(active))
  })

  test('bumps the owned chip when the member buys this item, swapping the count at the peak', async () => {
    shop.owned.value = 1
    inventoryStore.ownedCountOf.mockImplementation(() => shop.owned.value)
    const row = mountRow()
    const chip = row.medal.owned

    shop.owned.value = 2
    await shop.events.purchased.emit({
      item: REDEMPTION,
      balance: { from: 50, to: 50 - REDEMPTION.cost },
      owned: { from: 1, to: 2 }
    })
    await nextTick()

    expect(bumpCount).toHaveBeenCalledExactlyOnceWith(chip.element, expect.any(Function))
    expect(chip.text()).toBe('×1')

    shop.peaks[0]()
    await nextTick()

    expect(chip.text()).toBe('×2')
  })

  test('leaves the chip still when another item is bought', async () => {
    mountRow()

    await shop.events.purchased.emit({
      item: HOT_HAND,
      balance: { from: 50, to: 50 - HOT_HAND.cost },
      owned: { from: 0, to: 1 }
    })

    expect(bumpCount).not.toHaveBeenCalled()
  })

  test('follows a count change that no purchase caused without a bump', async () => {
    inventoryStore.ownedCountOf.mockImplementation(() => shop.owned.value)
    const row = mountRow()

    shop.owned.value = 3
    await nextTick()

    expect(bumpCount).not.toHaveBeenCalled()
    expect(row.medal.owned.text()).toBe('×3')
  })

  test('tints its medal with the item palette', () => {
    const row = mountRow()

    expect(row.medal.root.attributes('data-palette')).toBe('teal')
  })

  test('an active row holds the selected state on the yellow palette without the tap sweep', () => {
    const row = mountRow({ active: true })

    expect(row.attr('data-active')).toBe('true')
    expect(row.attr('data-tap-active')).toBeUndefined()
    expect(row.attr('data-palette')).toBe('yellow')
  })

  test('an inactive row holds no selected state', () => {
    const row = mountRow({ active: false })

    expect(row.attr('data-active')).toBe('false')
    expect(row.attr('data-tap-active')).toBeUndefined()
  })

  test('hovering an inactive row raises the yellow sweep', async () => {
    fine_pointer.value = true
    const row = mountRow({ active: false })

    await row.trigger('pointerenter')

    expect(row.attr('data-tap-active')).toBe('true')
    expect(row.attr('data-palette')).toBe('yellow')
    expect(row.sliding_stripes.exists()).toBe(true)
  })

  test('hovering the active row slides its stripes', async () => {
    fine_pointer.value = true
    const row = mountRow({ active: true })

    await row.trigger('pointerenter')

    expect(row.attr('data-tap-active')).toBe('true')
    expect(row.sliding_stripes.exists()).toBe(true)
  })

  test('marks itself expanded only when asked', () => {
    expect(mountRow({ expanded: true }).attr('data-expanded')).toBe('true')
    expect(mountRow().attr('data-expanded')).toBeUndefined()
  })

  test('tapping the row emits select', async () => {
    const row = mountRow()

    await row.trigger('click')

    expect(row.emitted('select')).toHaveLength(1)
  })
})
