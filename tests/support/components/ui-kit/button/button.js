import UiButton from '@/components/ui-kit/button/index.vue'
import UiTooltip from '@/components/ui-kit/tooltip.vue'
import { Section } from '@tests/support/vtu/section'
import { BUTTON } from './selectors.js'

export class Button extends Section {
  static map = BUTTON
  static component = UiButton

  get content() {
    return this.el('content')
  }

  get icon_left() {
    return this.el('icon-left')
  }

  get label() {
    return this.el('label')
  }

  get labels() {
    return this.all('label')
  }

  get icon_right() {
    return this.el('icon-right')
  }

  get trailing() {
    return this.el('trailing')
  }

  get badge() {
    return this.el('badge')
  }

  get badge_overflow() {
    return this.el('badge-overflow')
  }

  get tooltip() {
    return this.child(UiTooltip)
  }
}
