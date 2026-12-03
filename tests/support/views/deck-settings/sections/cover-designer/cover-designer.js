import CoverDesignerComponent from '@/views/deck-settings/cover-designer/index.vue'
import { Section } from '@tests/support/vtu/section'
import UiThemePicker from '@/components/ui-kit/theme-picker.vue'
import UiPatternPicker from '@/components/ui-kit/pattern-picker.vue'
import IconPickerComponent from '@/views/deck-settings/cover-designer/icon-picker.vue'
import { COVER_DESIGNER } from './selectors.js'

export class CoverDesigner extends Section {
  static map = COVER_DESIGNER
  static component = CoverDesignerComponent

  get controls() {
    return this.el('controls')
  }

  get theme_picker() {
    return this.child(UiThemePicker)
  }

  get icon_picker() {
    return this.child(IconPickerComponent)
  }

  get pattern_picker() {
    return this.child(UiPatternPicker)
  }
}
