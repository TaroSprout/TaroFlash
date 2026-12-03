import ShopDetailComponent from '@/views/shop/shop-detail.vue'
import UiIcon from '@/components/ui-kit/icon.vue'
import { Section } from '@tests/support/vtu/section'
import { RewardCard } from '@tests/support/components/rewards/reward-card/reward-card.js'
import { RewardCardPanel } from '@tests/support/components/rewards/reward-card/panel/panel.js'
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

  get in_title() {
    return new ShopDetail(() => this.title, { rootless: true })
  }

  get in_tilt() {
    return new ShopDetail(() => this.tilt, { rootless: true })
  }

  get reward_card() {
    return new RewardCard(this)
  }

  get medal() {
    return new RewardCardPanel(this).medal
  }

  get medal_icon() {
    return this.medal.findComponent(UiIcon)
  }

  get buy_button() {
    return new ShopBuyButton(this)
  }
}
