import UiOptionGroup from '@/components/ui-kit/option-group.vue'
import { Section } from '@tests/support/vtu/section'
import { OPTION_GROUP } from './selectors.js'

export class OptionGroup extends Section {
  static map = OPTION_GROUP
  static component = UiOptionGroup

  get options() {
    return this.all('option')
  }
}
