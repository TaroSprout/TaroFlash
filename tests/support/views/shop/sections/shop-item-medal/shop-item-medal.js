import ShopItemMedalComponent from '@/views/shop/shop-item-medal.vue'
import { Section } from '@tests/support/vtu/section'
import { SHOP_ITEM_MEDAL } from './selectors.js'

export class ShopItemMedal extends Section {
  static map = SHOP_ITEM_MEDAL
  static component = ShopItemMedalComponent

  get owned() {
    return this.el('owned')
  }
}
