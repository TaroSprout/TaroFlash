import PresetChipComponent from '@/views/deck-settings/tab-review-pacing/preset-chip.vue'
import { Section } from '@tests/support/vtu/section'
import UiDropdownButton from '@/components/ui-kit/dropdown-button/index.vue'
import { PRESET_CHIP } from './selectors.js'

export class PresetChip extends Section {
  static map = PRESET_CHIP
  static component = PresetChipComponent

  get dropdown() {
    return this.child(UiDropdownButton)
  }
}
