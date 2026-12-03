import ShopLockedRowsComponent from '@/views/shop/shop-locked-rows.vue'
import { Section } from '@tests/support/vtu/section'
import { SHOP_LOCKED_ROWS } from './selectors.js'

export class ShopLockedRows extends Section {
  static map = SHOP_LOCKED_ROWS
  static component = ShopLockedRowsComponent

  get rows() {
    return this.all('row')
  }
}
