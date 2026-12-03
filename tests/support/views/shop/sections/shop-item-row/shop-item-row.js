import ShopItemRowComponent from '@/views/shop/shop-item-row.vue'
import { Section } from '@tests/support/vtu/section'
import { Paperclips } from '@tests/support/components/ui-kit/paperclips/paperclips.js'
import { SHOP_ITEM_ROW } from './selectors.js'

export class ShopItemRow extends Section {
  static map = SHOP_ITEM_ROW
  static component = ShopItemRowComponent

  get medal() {
    return this.el('medal')
  }

  get owned() {
    return this.el('owned')
  }

  get medal_owned() {
    return new ShopItemRow(() => this.medal, { rootless: true }).owned
  }

  get name() {
    return this.el('name')
  }

  get price() {
    return new Paperclips(() => this.el('price'), { rootless: true })
  }

  get sliding_stripes() {
    return this.root.find('[class*="bgx-slide"]')
  }
}
