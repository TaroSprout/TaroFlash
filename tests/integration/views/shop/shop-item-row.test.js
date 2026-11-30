import { describe, test, expect, vi } from 'vite-plus/test'
import { mount } from '@vue/test-utils'
import { testidEl } from '@tests/helpers/testid-el'
import ShopItemRow from '@/views/shop/shop-item-row.vue'
import { SHOP_ITEMS } from '@/views/shop/catalog'

vi.mock('@/platform/media-query', () => ({
  useMediaQuery: () => ({ value: false }),
  useMatchMedia: () => ({ value: false })
}))

const [REPRIEVE] = SHOP_ITEMS

function mountRow(props = {}) {
  return mount(ShopItemRow, { props: { item: REPRIEVE, active: false, ...props } })
}

describe('ShopItemRow', () => {
  test('shows the item name, owned count and price', () => {
    const wrapper = mountRow()

    expect(testidEl(wrapper, 'shop-item-row__name').text()).toBe('Reprieve')
    expect(testidEl(wrapper, 'shop-item-row__owned').text()).toBe('×0')
    expect(testidEl(wrapper, 'ui-kit-paperclips__amount').text()).toBe('20')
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

  test('an inactive row carries no palette and no held state', () => {
    const wrapper = mountRow({ active: false })

    expect(wrapper.attributes('data-active')).toBe('false')
    expect(wrapper.attributes('data-tap-active')).toBeUndefined()
    expect(wrapper.attributes('data-palette')).toBeUndefined()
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
