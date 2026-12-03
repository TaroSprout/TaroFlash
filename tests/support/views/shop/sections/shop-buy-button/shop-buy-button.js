import ShopBuyButtonComponent from '@/views/shop/shop-buy-button.vue'
import { Section } from '@tests/support/vtu/section'
import { Button } from '@tests/support/components/ui-kit/button/button.js'
import { Paperclips } from '@tests/support/components/ui-kit/paperclips/paperclips.js'
import { SHOP_BUY_BUTTON } from './selectors.js'

export class ShopBuyButton extends Section {
  static map = SHOP_BUY_BUTTON
  static component = ShopBuyButtonComponent

  get badge() {
    return new Button(this, { rootless: true }).badge
  }

  get price() {
    return new Paperclips(this)
  }
}
