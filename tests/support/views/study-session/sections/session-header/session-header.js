import SessionHeaderComponent from '@/views/study-session/session-header.vue'
import { Section } from '@tests/support/vtu/section'
import { DialogCardHeader } from '@tests/support/components/layout-kit/dialog-card/dialog-card-header/dialog-card-header.js'
import { SESSION_HEADER } from './selectors.js'

export class SessionHeader extends Section {
  static map = SESSION_HEADER
  static component = SessionHeaderComponent

  get header() {
    return new DialogCardHeader(this)
  }

  get center_swap() {
    return this.el('center-swap')
  }

  get titles() {
    return this.all('title')
  }
}
