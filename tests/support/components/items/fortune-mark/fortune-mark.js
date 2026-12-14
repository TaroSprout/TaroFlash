import { FortuneMark as FortuneMarkComponent } from '@/components/items'
import UiClippedChip from '@/components/ui-kit/clipped-chip.vue'
import { Section } from '@tests/support/vtu/section'
import { IconLabel } from '@tests/support/components/ui-kit/icon-label/icon-label.js'
import { FORTUNE_MARK } from './selectors.js'

export class FortuneMark extends Section {
  static map = FORTUNE_MARK
  static component = FortuneMarkComponent

  get chip() {
    return this.child(UiClippedChip)
  }

  get lockup() {
    return new IconLabel(this, { rootless: true })
  }
}
