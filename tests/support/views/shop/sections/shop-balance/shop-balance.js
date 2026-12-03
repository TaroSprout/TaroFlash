import ShopBalanceComponent from '@/views/shop/shop-balance.vue'
import { Section } from '@tests/support/vtu/section'
import { Paperclips } from '@tests/support/components/ui-kit/paperclips/paperclips.js'
import { SHOP_BALANCE } from './selectors.js'

export class ShopBalance extends Section {
  static map = SHOP_BALANCE
  static component = ShopBalanceComponent

  get pill() {
    return new Paperclips(() => this.el('pill'), { rootless: true })
  }

  get floater() {
    return this.el('floater')
  }
}
