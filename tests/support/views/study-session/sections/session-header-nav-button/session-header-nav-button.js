import SessionHeaderNavButtonComponent from '@/views/study-session/session-header-nav-button.vue'
import { Section } from '@tests/support/vtu/section'
import { SESSION_HEADER_NAV_BUTTON } from './selectors.js'

export class SessionHeaderNavButton extends Section {
  static map = SESSION_HEADER_NAV_BUTTON
  static component = SessionHeaderNavButtonComponent

  get close() {
    return this.el('close')
  }

  get back() {
    return this.el('back')
  }

  get stop() {
    return this.el('stop')
  }
}
