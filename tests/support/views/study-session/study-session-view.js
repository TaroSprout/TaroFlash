import StudySession from '@/views/study-session/index.vue'
import { Section } from '@tests/support/vtu/section'
import { View } from '@tests/support/vtu/view'
import { DIALOG_CARD } from '@tests/support/components/layout-kit/dialog-card/selectors.js'
import { DialogCardHeader } from '@tests/support/components/layout-kit/dialog-card/dialog-card-header/dialog-card-header.js'
import { SessionHeaderMenu } from './sections/session-header-menu/session-header-menu.js'
import { SessionHeaderNavButton } from './sections/session-header-nav-button/session-header-nav-button.js'
import { SessionToolbar } from './sections/session-toolbar/session-toolbar.js'
import { StudyFlipDoneFooter } from './sections/study-flip-done-footer/study-flip-done-footer.js'
import { STUDY_SESSION, STUDY_SESSION_SUMMARY_CONTROLS } from './selectors.js'

const stub = (id) => `[data-testid="${id}"]`

class StudySessionCard extends Section {
  static map = { ...DIALOG_CARD, rootless: true }

  get toolbar() {
    return this.el('toolbar')
  }
}

class StudySessionSummaryControls extends Section {
  static map = STUDY_SESSION_SUMMARY_CONTROLS

  get select_button() {
    return this.el('select-button')
  }

  get bulk_actions() {
    return this.el('bulk-actions')
  }
}

export class StudySessionView extends View {
  static map = STUDY_SESSION
  static component = StudySession

  get outlet() {
    return this.el('outlet')
  }

  get payout_stage() {
    return this.el('payout-stage')
  }

  get progress() {
    return this.el('progress')
  }

  get progress_controls() {
    return this.progress.findAll('button, a, input, [tabindex]')
  }

  get header() {
    return new DialogCardHeader(this.wrapper)
  }

  get toolbar() {
    return new StudySessionCard(this.wrapper).toolbar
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

  get summary_controls() {
    return new StudySessionSummaryControls(this.wrapper)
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

  get summary_component() {
    return this.wrapper.findComponent({ name: 'SessionSummary' })
  }

  get summary_category_component() {
    return this.wrapper.findComponent({ name: 'SessionSummaryCategory' })
  }

  get studying_stub() {
    return this.wrapper.find(stub('session-studying-stub'))
  }

  get summary_stub() {
    return this.wrapper.find(stub('session-summary-stub'))
  }

  get summary_open_category_stub() {
    return this.wrapper.find(stub('summary-open-category-btn'))
  }

  get payout_stub() {
    return this.wrapper.find(stub('session-payout-stub'))
  }

  get payout_stats_stub() {
    return this.wrapper.find(stub('session-payout__stats-button'))
  }

  get payout_close_stub() {
    return this.wrapper.find(stub('payout-close-btn'))
  }

  get payout_stub_in_stage() {
    return this.payout_stage.find(stub('session-payout-stub'))
  }

  get payout_stub_in_outlet() {
    return this.outlet.find(stub('session-payout-stub'))
  }

  get summary_category_stub() {
    return this.wrapper.find(stub('session-summary-category-stub'))
  }

  get settings_stub() {
    return this.wrapper.find(stub('session-settings-stub'))
  }

  get rating_buttons_stub() {
    return this.wrapper.find(stub('rating-buttons-stub'))
  }
}
