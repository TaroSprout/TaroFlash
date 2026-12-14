import UiIcon from '@/components/ui-kit/icon.vue'
import UiIconLabel from '@/components/ui-kit/icon-label.vue'
import { Section } from '@tests/support/vtu/section'
import { ICON_LABEL } from './selectors.js'

export class IconLabel extends Section {
  static map = ICON_LABEL
  static component = UiIconLabel

  get label() {
    return this.el('label')
  }

  get icon() {
    return this.child(UiIcon)
  }
}
