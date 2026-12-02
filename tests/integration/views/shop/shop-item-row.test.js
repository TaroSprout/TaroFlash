import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { testidEl } from '@tests/helpers/testid-el'
import ShopItemRow from '@/views/shop/shop-item-row.vue'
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

const [REPRIEVE, ASCENDANT] = SHOP_CATALOG

function mountRow(props = {}) {
  return mount(ShopItemRow, { props: { item: REPRIEVE, active: false, ...props } })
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
    const wrapper = mountRow()

    expect(testidEl(wrapper, 'shop-item-row__name').text()).toBe('Reprieve')
    expect(testidEl(wrapper, 'shop-item-row__owned').text()).toBe('×0')
    expect(testidEl(wrapper, 'ui-kit-paperclips__amount').text()).toBe(String(REPRIEVE.cost))
  })

  test('shows how many of the item the member owns', () => {
    inventoryStore.ownedCountOf.mockReturnValue(3)

    const wrapper = mountRow()

    expect(inventoryStore.ownedCountOf).toHaveBeenCalledWith(REPRIEVE.key)
    expect(testidEl(wrapper, 'shop-item-row__owned').text()).toBe('×3')
  })

  test('pins the owned count to the medal on the yellow palette', () => {
    const medal = testidEl(mountRow(), 'shop-item-row__medal')

    expect(testidEl(medal, 'shop-item-row__owned').attributes('data-palette')).toBe('yellow')
  })

  test.each([true, false])('the owned chip follows the row selected state (%s)', (active) => {
    const chip = testidEl(mountRow({ active }), 'shop-item-row__owned')

    expect(chip.attributes('data-active')).toBe(String(active))
  })

  test('bumps the owned chip when the member buys this item, swapping the count at the peak', async () => {
    shop.owned.value = 1
    inventoryStore.ownedCountOf.mockImplementation(() => shop.owned.value)
    const wrapper = mountRow()
    const chip = testidEl(wrapper, 'shop-item-row__owned')

    shop.owned.value = 2
    await shop.events.purchased.emit({
      item: REPRIEVE,
      balance: { from: 50, to: 50 - REPRIEVE.cost },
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
      item: ASCENDANT,
      balance: { from: 50, to: 50 - ASCENDANT.cost },
      owned: { from: 0, to: 1 }
    })

    expect(bumpCount).not.toHaveBeenCalled()
  })

  test('follows a count change that no purchase caused without a bump', async () => {
    inventoryStore.ownedCountOf.mockImplementation(() => shop.owned.value)
    const wrapper = mountRow()

    shop.owned.value = 3
    await nextTick()

    expect(bumpCount).not.toHaveBeenCalled()
    expect(testidEl(wrapper, 'shop-item-row__owned').text()).toBe('×3')
  })

  test('tints its medal with the item palette', () => {
    const wrapper = mountRow()

    expect(testidEl(wrapper, 'shop-item-row__medal').attributes('data-palette')).toBe('teal')
  })

  test('an active row holds the selected state on the yellow palette without the tap sweep', () => {
    const wrapper = mountRow({ active: true })

    expect(wrapper.attributes('data-active')).toBe('true')
    expect(wrapper.attributes('data-tap-active')).toBeUndefined()
    expect(wrapper.attributes('data-palette')).toBe('yellow')
  })

  test('an inactive row holds no selected state', () => {
    const wrapper = mountRow({ active: false })

    expect(wrapper.attributes('data-active')).toBe('false')
    expect(wrapper.attributes('data-tap-active')).toBeUndefined()
  })

  test('hovering an inactive row raises the yellow sweep', async () => {
    fine_pointer.value = true
    const wrapper = mountRow({ active: false })

    await wrapper.trigger('pointerenter')

    expect(wrapper.attributes('data-tap-active')).toBe('true')
    expect(wrapper.attributes('data-palette')).toBe('yellow')
    expect(wrapper.find('[class*="bgx-slide"]').exists()).toBe(true)
  })

  test('hovering the active row slides its stripes', async () => {
    fine_pointer.value = true
    const wrapper = mountRow({ active: true })

    await wrapper.trigger('pointerenter')

    expect(wrapper.attributes('data-tap-active')).toBe('true')
    expect(wrapper.find('[class*="bgx-slide"]').exists()).toBe(true)
  })

  test('marks itself expanded only when asked', () => {
    expect(mountRow({ expanded: true }).attributes('data-expanded')).toBe('true')
    expect(mountRow().attributes('data-expanded')).toBeUndefined()
  })

  test('tapping the row emits select', async () => {
    const wrapper = mountRow()

    await wrapper.trigger('click')

    expect(wrapper.emitted('select')).toHaveLength(1)
  })
})
