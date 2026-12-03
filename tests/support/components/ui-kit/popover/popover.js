import UiPopover from '@/components/ui-kit/popover.vue'
import { Section } from '@tests/support/vtu/section'
import { POPOVER } from './selectors.js'

export class Popover extends Section {
  static map = POPOVER
  static component = UiPopover

  get arrow() {
    return this.el('arrow')
  }

  get arrow_svg() {
    return this.arrow.find('svg')
  }
}
