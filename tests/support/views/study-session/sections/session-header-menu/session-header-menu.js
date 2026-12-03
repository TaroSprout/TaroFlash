import SessionHeaderMenuComponent from '@/views/study-session/session-header-menu.vue'
import { Section } from '@tests/support/vtu/section'
import { SESSION_HEADER_MENU } from './selectors.js'

export class SessionHeaderMenu extends Section {
  static map = SESSION_HEADER_MENU
  static component = SessionHeaderMenuComponent

  get menu() {
    return this.el('menu')
  }

  option(value) {
    return this.scope_root.find(`[data-testid="dropdown-select-${value}"]`)
  }
}
