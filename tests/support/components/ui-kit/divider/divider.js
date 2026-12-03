import UiDivider from '@/components/ui-kit/divider.vue'
import { Section } from '@tests/support/vtu/section'
import { DIVIDER } from './selectors.js'

export class Divider extends Section {
  static map = DIVIDER
  static component = UiDivider

  get rule() {
    return this.root.find('hr')
  }

  get rules() {
    return this.root.findAll('hr')
  }
}
