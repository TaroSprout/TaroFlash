import ButtonBadgeComponent from '@/components/ui-kit/button/badge.vue'
import { Section } from '@tests/support/vtu/section'
import { BUTTON_BADGE } from './selectors.js'

export class ButtonBadge extends Section {
  static map = BUTTON_BADGE
  static component = ButtonBadgeComponent

  get badge() {
    return this.el('badge')
  }

  get badge_overflow() {
    return this.el('badge-overflow')
  }
}
