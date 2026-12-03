import UiScrollBar from '@/components/ui-kit/scroll-bar.vue'
import { Section } from '@tests/support/vtu/section'
import { SCROLL_BAR } from './selectors.js'

export class ScrollBar extends Section {
  static map = SCROLL_BAR
  static component = UiScrollBar

  get thumb() {
    return this.el('thumb')
  }
}
