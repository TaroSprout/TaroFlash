import ShopDetailComponent from '@/views/shop/shop-detail.vue'
import UiIcon from '@/components/ui-kit/icon.vue'
import { Section } from '@tests/support/vtu/section'
import { IconLabel } from '@tests/support/components/ui-kit/icon-label/icon-label.js'
import { PowerupCard } from '@tests/support/components/items/powerup-card/powerup-card.js'
import { ShopBuyButton } from '../shop-buy-button/shop-buy-button.js'
import { SHOP_DETAIL } from './selectors.js'

export class ShopDetail extends Section {
  static map = SHOP_DETAIL
  static component = ShopDetailComponent

  get frame() {
    return this.el('frame')
  }

  get tilt() {
    return this.el('tilt')
  }

  get card() {
    return this.el('card')
  }

  get title() {
    return this.el('title')
  }

  get name() {
    return this.el('name')
  }

  get owned() {
    return this.el('owned')
  }

  get owned_count() {
    return this.el('owned-count')
  }

  get owned_icon() {
    return this.owned.findComponent(UiIcon)
  }

  get description() {
    return this.el('description')
  }

  get fortune_mark() {
    return this.description.find('[data-testid="fortune-mark"]')
  }

  get fortune_label() {
    return new IconLabel(() => this.fortune_mark, { rootless: true }).label
  }

  get fortune_icon() {
    return this.fortune_mark.findComponent(UiIcon)
  }

  get trait_marks() {
    return IconLabel.every(() => this.description)
  }

  get in_title() {
    return new ShopDetail(() => this.title, { rootless: true })
  }

  get in_tilt() {
    return new ShopDetail(() => this.tilt, { rootless: true })
  }

  get powerup_card() {
    return new PowerupCard(this)
  }

  get card_icons() {
    return this.card.findAllComponents(UiIcon)
  }

  get buy_button() {
    return new ShopBuyButton(this)
  }
}
