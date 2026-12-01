import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { mount } from '@vue/test-utils'
import { testidEl } from '@tests/helpers/testid-el'
import ShopItemRow from '@/views/shop/shop-item-row.vue'
import { SHOP_CATALOG } from '@/views/shop/catalog'

const fine_pointer = vi.hoisted(() => ({ value: false }))

vi.mock('@/platform/media-query', () => ({
  useMediaQuery: () => fine_pointer,
  useMatchMedia: () => fine_pointer
}))

const shopStore = vi.hoisted(() => ({ ownedCountOf: vi.fn(() => 0) }))

vi.mock('@/stores/shop', () => ({ useShopStore: () => shopStore }))

const [REPRIEVE] = SHOP_CATALOG

function mountRow(props = {}) {
  return mount(ShopItemRow, { props: { item: REPRIEVE, active: false, ...props } })
}

beforeEach(() => {
  fine_pointer.value = false
  shopStore.ownedCountOf.mockReset().mockReturnValue(0)
})

describe('ShopItemRow', () => {
  test('shows the item name, owned count and price', () => {
    const wrapper = mountRow()

    expect(testidEl(wrapper, 'shop-item-row__name').text()).toBe('Reprieve')
    expect(testidEl(wrapper, 'shop-item-row__owned').text()).toBe('×0')
    expect(testidEl(wrapper, 'ui-kit-paperclips__amount').text()).toBe(String(REPRIEVE.cost))
  })

  test('shows how many of the item the member owns', () => {
    shopStore.ownedCountOf.mockReturnValue(3)

    const wrapper = mountRow()

    expect(shopStore.ownedCountOf).toHaveBeenCalledWith(REPRIEVE.key)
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
