import UiTooltip from '@/components/ui-kit/tooltip.vue'
import { Section } from '@tests/support/vtu/section'
import { TOOLTIP } from './selectors.js'

export class Tooltip extends Section {
  static map = TOOLTIP
  static component = UiTooltip
  static from_body = true
}
