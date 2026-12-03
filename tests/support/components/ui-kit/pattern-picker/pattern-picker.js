import UiPatternPicker from '@/components/ui-kit/pattern-picker.vue'
import UiIcon from '@/components/ui-kit/icon.vue'
import { Section } from '@tests/support/vtu/section'
import { PATTERN_PICKER } from './selectors.js'

export class PatternPicker extends Section {
  static map = PATTERN_PICKER
  static component = UiPatternPicker

  option(pattern) {
    return this.keyed('option-', pattern)
  }

  tick(pattern) {
    return this.option(pattern).findComponent(UiIcon)
  }
}
