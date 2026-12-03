import DockChipComponent from '@/components/taro-phone/dock-chip.vue'
import TaroPhoneSmComponent from '@/components/taro-phone/taro-phone-sm.vue'
import { Section } from '@tests/support/vtu/section'
import { DOCK_CHIP } from './selectors.js'

export class DockChip extends Section {
  static map = DOCK_CHIP
  static component = DockChipComponent

  get phone() {
    return this.child(TaroPhoneSmComponent)
  }
}
