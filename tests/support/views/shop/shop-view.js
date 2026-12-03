import Shop from '@/views/shop/index.vue'
import { View } from '@tests/support/vtu/view'
import { DialogCardHeader } from '@tests/support/components/layout-kit/dialog-card/dialog-card-header/dialog-card-header.js'
import { ShopBalance } from './sections/shop-balance/shop-balance.js'
import { ShopDetail } from './sections/shop-detail/shop-detail.js'
import { ShopItemList } from './sections/shop-item-list/shop-item-list.js'
import { SHOP } from './selectors.js'

export class ShopView extends View {
  static map = SHOP
  static component = Shop

  get header() {
    return new DialogCardHeader(this)
  }

  get balance() {
    return new ShopBalance(() => this.header.end)
  }

  get item_list() {
    return new ShopItemList(this)
  }

  get rows() {
    return this.item_list.rows
  }

  get detail() {
    return new ShopDetail(this)
  }
}
