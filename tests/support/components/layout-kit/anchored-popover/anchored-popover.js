import AnchoredPopoverComponent from '@/components/layout-kit/anchored-popover/index.vue'
import { Section } from '@tests/support/vtu/section'
import { ANCHORED_POPOVER } from './selectors.js'

export class AnchoredPopover extends Section {
  static map = ANCHORED_POPOVER
  static component = AnchoredPopoverComponent
  static from_body = true

  get scroller() {
    return this.el('scroller')
  }

  get content() {
    return this.el('content')
  }
}
