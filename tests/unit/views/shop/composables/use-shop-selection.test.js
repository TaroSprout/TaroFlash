import { describe, test, expect } from 'vite-plus/test'
import { useShopSelection } from '@/views/shop/composables/use-shop-selection'
import { SHOP_CATALOG } from '@/views/shop/catalog'

describe('useShopSelection', () => {
  test('exposes the catalog items', () => {
    const { items } = useShopSelection()

    expect(items).toBe(SHOP_CATALOG)
  })

  test('selects the first item by default', () => {
    const { selected_key, selected } = useShopSelection()

    expect(selected_key.value).toBe('redemption')
    expect(selected.value).toBe(SHOP_CATALOG[0])
  })

  test('select moves the selection to the named item', () => {
    const { selected_key, selected, select } = useShopSelection()

    select('hot_hand')

    expect(selected_key.value).toBe('hot_hand')
    expect(selected.value.key).toBe('hot_hand')
  })

  test('each call keeps its own selection', () => {
    const first = useShopSelection()
    const second = useShopSelection()

    first.select('hot_hand')

    expect(second.selected_key.value).toBe('redemption')
  })
})
