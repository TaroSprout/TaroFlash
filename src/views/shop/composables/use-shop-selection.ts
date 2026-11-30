import { computed, ref } from 'vue'
import { SHOP_ITEMS, type ShopItem, type ShopItemId } from '../catalog'

export function useShopSelection() {
  const items = SHOP_ITEMS
  const selected_id = ref<ShopItemId>(SHOP_ITEMS[0].id)

  const selected = computed<ShopItem>(
    () => SHOP_ITEMS.find((item) => item.id === selected_id.value) ?? SHOP_ITEMS[0]
  )

  function select(item_id: ShopItemId) {
    selected_id.value = item_id
  }

  return { items, selected_id, selected, select }
}
