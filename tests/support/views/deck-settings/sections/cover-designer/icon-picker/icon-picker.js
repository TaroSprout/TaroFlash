import IconPickerComponent from '@/views/deck-settings/cover-designer/icon-picker.vue'
import { Section } from '@tests/support/vtu/section'
import UiIcon from '@/components/ui-kit/icon.vue'
import { ICON_PICKER } from './selectors.js'

export class IconPicker extends Section {
  static map = ICON_PICKER
  static component = IconPickerComponent

  option(key) {
    return this.keyed('option-', key)
  }

  get label() {
    return this.outer('label')
  }

  option_icon(name) {
    return this.option(name).findComponent(UiIcon)
  }
}
