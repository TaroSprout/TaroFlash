import { describe, test, expect } from 'vite-plus/test'
import { useShopSelection } from '@/views/shop/composables/use-shop-selection'
import { SHOP_ITEMS } from '@/views/shop/catalog'

describe('useShopSelection', () => {
  test('exposes the catalog items', () => {
    const { items } = useShopSelection()

    expect(items).toBe(SHOP_ITEMS)
  })

  test('selects the first item by default', () => {
    const { selected_id, selected } = useShopSelection()

    expect(selected_id.value).toBe('reprieve')
    expect(selected.value).toBe(SHOP_ITEMS[0])
  })

  test('select moves the selection to the named item', () => {
    const { selected_id, selected, select } = useShopSelection()

    select('ascendant')

    expect(selected_id.value).toBe('ascendant')
    expect(selected.value.id).toBe('ascendant')
  })

  test('each call keeps its own selection', () => {
    const first = useShopSelection()
    const second = useShopSelection()

    first.select('ascendant')

    expect(second.selected_id.value).toBe('reprieve')
  })
})
