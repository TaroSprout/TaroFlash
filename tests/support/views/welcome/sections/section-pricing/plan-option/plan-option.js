import PlanOptionComponent from '@/views/welcome/section-pricing/plan-option.vue'
import UiIcon from '@/components/ui-kit/icon.vue'
import { Section } from '@tests/support/vtu/section'
import { PLAN_OPTION } from './selectors.js'

export class PlanOptionItem extends Section {
  static map = PLAN_OPTION
  static rootless = true

  get icon() {
    return this.child(UiIcon)
  }
}

export class PlanOption extends Section {
  static map = PLAN_OPTION
  static component = PlanOptionComponent

  get name() {
    return this.el('name')
  }

  get price() {
    return this.el('price')
  }

  get price_markup() {
    return this.price.find('span')
  }

  get divider() {
    return this.el('divider')
  }

  get list() {
    return this.el('list')
  }

  get items() {
    return this.list
      .findAll('li')
      .map((_, index) => new PlanOptionItem(() => this.list.findAll('li')[index]))
  }
}
