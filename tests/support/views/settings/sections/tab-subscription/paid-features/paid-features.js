import PaidFeaturesComponent from '@/views/settings/tab-subscription/paid-features.vue'
import UiButton from '@/components/ui-kit/button/index.vue'
import UiTappable from '@/components/ui-kit/tappable.vue'
import { Section } from '@tests/support/vtu/section'
import { PAID_FEATURES } from './selectors.js'

export class PaidFeatures extends Section {
  static map = PAID_FEATURES
  static component = PaidFeaturesComponent

  get body() {
    return this.el('body')
  }

  get upgrade() {
    return this.el('upgrade')
  }

  get upgrade_button() {
    return this.child(UiButton)
  }

  get tappable() {
    return this.child(UiTappable)
  }

  get heading() {
    return this.el('heading')
  }

  get price() {
    return this.el('price')
  }

  get list() {
    return this.el('list')
  }

  get items() {
    return this.all('item')
  }
}
