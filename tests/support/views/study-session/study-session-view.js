import StudySession from '@/views/study-session/index.vue'
import { View } from '@tests/support/vtu/view'
import { DialogCard } from '@tests/support/components/layout-kit/dialog-card/dialog-card.js'
import { DialogCardHeader } from '@tests/support/components/layout-kit/dialog-card/dialog-card-header/dialog-card-header.js'
import { SessionHeaderMenu } from './sections/session-header-menu/session-header-menu.js'
import { SessionHeaderNavButton } from './sections/session-header-nav-button/session-header-nav-button.js'
import { SessionToolbar } from './sections/session-toolbar/session-toolbar.js'
import { StudyFlipDoneFooter } from './sections/study-flip-done-footer/study-flip-done-footer.js'
import { STUDY_SESSION } from './selectors.js'

export class StudySessionView extends View {
  static map = STUDY_SESSION
  static component = StudySession

  get outlet() {
    return this.el('outlet')
  }

  get payout_stage() {
    return this.el('payout-stage')
  }

  get header() {
    return new DialogCardHeader(this.wrapper)
  }

  get toolbar() {
    return new DialogCard(this.wrapper, { rootless: true }).toolbar
  }

  get header_nav() {
    return new SessionHeaderNavButton(this.wrapper)
  }

  header_button(mode) {
    return this.header_nav.el(mode)
  }

  get header_menu() {
    return new SessionHeaderMenu(this.wrapper).menu
  }

  get header_menu_component() {
    return this.wrapper.findComponent({ name: 'SessionHeaderMenu' })
  }

  get session_toolbar() {
    return new SessionToolbar(this.wrapper)
  }

  get flip_done_footer() {
    return new StudyFlipDoneFooter(this.wrapper)
  }

  get pagers() {
    return this.wrapper.findAllComponents({ name: 'DialogCardPager' })
  }

  get payout_component() {
    return this.wrapper.findComponent({ name: 'SessionPayout' })
  }
}
