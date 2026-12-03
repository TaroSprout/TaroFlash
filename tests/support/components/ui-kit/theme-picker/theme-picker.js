import UiThemePicker from '@/components/ui-kit/theme-picker.vue'
import UiIcon from '@/components/ui-kit/icon.vue'
import { Section } from '@tests/support/vtu/section'
import { THEME_PICKER } from './selectors.js'

export class ThemePicker extends Section {
  static map = THEME_PICKER
  static component = UiThemePicker

  get label() {
    return this.el('label')
  }

  option(palette) {
    return this.keyed('option-', palette)
  }

  tick(palette) {
    return this.option(palette).findComponent(UiIcon)
  }
}
