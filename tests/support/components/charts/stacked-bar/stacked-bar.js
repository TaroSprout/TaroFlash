import StackedBarComponent from '@/components/charts/stacked-bar.vue'
import { Section } from '@tests/support/vtu/section'
import { STACKED_BAR } from './selectors.js'

export class StackedBar extends Section {
  static map = STACKED_BAR
  static component = StackedBarComponent

  get segment() {
    return this.el('segment')
  }

  get segments() {
    return this.all('segment')
  }
}
