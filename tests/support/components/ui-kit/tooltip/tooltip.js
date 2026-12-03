import UiTooltip from '@/components/ui-kit/tooltip.vue'
import { Section } from '@tests/support/vtu/section'
import { TOOLTIP } from './selectors.js'

export class Tooltip extends Section {
  static map = TOOLTIP
  static component = UiTooltip
  static from_body = true

  static shown() {
    return new Tooltip(null)
  }

  static in_layer(layer) {
    return new Tooltip(layer, { from_body: false })
  }

  get trigger() {
    return this.mounted()
  }
}
