import ShopItemListComponent from '@/views/shop/shop-item-list.vue'
import { Section } from '@tests/support/vtu/section'
import { ShopInlineDetail } from '../shop-inline-detail/shop-inline-detail.js'
import { ShopItemRow } from '../shop-item-row/shop-item-row.js'
import { ShopLockedRows } from '../shop-locked-rows/shop-locked-rows.js'
import { SHOP_ITEM_LIST } from './selectors.js'

export class ShopItemList extends Section {
  static map = SHOP_ITEM_LIST
  static component = ShopItemListComponent

  get rows() {
    return ShopItemRow.every(this)
  }

  get inline_detail() {
    return new ShopInlineDetail(this)
  }

  get inline_details() {
    return ShopInlineDetail.every(this)
  }

  get locked() {
    return this.el('locked')
  }

  get locked_rows() {
    return new ShopLockedRows(() => this.locked)
  }
}
