import ShopInlineDetailComponent from '@/views/shop/shop-inline-detail.vue'
import { Section } from '@tests/support/vtu/section'
import { SHOP_INLINE_DETAIL } from './selectors.js'

export class ShopInlineDetail extends Section {
  static map = SHOP_INLINE_DETAIL
  static component = ShopInlineDetailComponent

  get description() {
    return this.el('description')
  }
}
