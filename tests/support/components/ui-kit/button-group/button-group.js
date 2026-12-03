import UiButtonGroup from '@/components/ui-kit/button-group.vue'
import { Section } from '@tests/support/vtu/section'
import { BUTTON_GROUP } from './selectors.js'

export class ButtonGroup extends Section {
  static map = BUTTON_GROUP
  static component = UiButtonGroup

  get buttons() {
    return this.all('button')
  }
}
