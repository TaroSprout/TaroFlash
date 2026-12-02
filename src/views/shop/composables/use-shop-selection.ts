import { computed, ref } from 'vue'
import type { ItemKey } from '@shared/items'
import { SHOP_CATALOG, type ShopItem } from '../catalog'

export function useShopSelection() {
  const items = SHOP_CATALOG
  const selected_key = ref<ItemKey>(SHOP_CATALOG[0].key)

  const selected = computed<ShopItem>(
    () => SHOP_CATALOG.find((item) => item.key === selected_key.value) ?? SHOP_CATALOG[0]
  )

  function select(item_key: ItemKey) {
    selected_key.value = item_key
  }

  return { items, selected_key, selected, select }
}
