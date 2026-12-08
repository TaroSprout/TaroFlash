import SessionToolbarComponent from '@/views/study-session/session-toolbar.vue'
import { Section } from '@tests/support/vtu/section'
import {
  SESSION_TOOLBAR,
  SESSION_TOOLBAR_CATEGORY,
  SESSION_TOOLBAR_SETTINGS,
  SESSION_TOOLBAR_SUMMARY
} from './selectors.js'

class SessionToolbarSettings extends Section {
  static map = SESSION_TOOLBAR_SETTINGS
}

class SessionToolbarSummary extends Section {
  static map = SESSION_TOOLBAR_SUMMARY
}

class SessionToolbarCategory extends Section {
  static map = SESSION_TOOLBAR_CATEGORY
}

export class SessionToolbar extends Section {
  static map = SESSION_TOOLBAR
  static component = SessionToolbarComponent

  get deal_hand() {
    return this.el('deal-hand')
  }

  get deal_hand_button() {
    return this.child(`[data-testid="${this.testid('deal-hand')}"]`)
  }

  get begin() {
    return this.el('begin')
  }

  get begin_button() {
    return this.child(`[data-testid="${this.testid('begin')}"]`)
  }

  get settings_reset() {
    return new SessionToolbarSettings(this).el('reset')
  }

  get summary_close() {
    return new SessionToolbarSummary(this).el('close')
  }

  get category_close() {
    return new SessionToolbarCategory(this).el('close')
  }

  get rating_buttons() {
    return this.child({ name: 'RatingButtons' })
  }

  get flip_done_footer() {
    return this.child({ name: 'StudyFlipDoneFooter' })
  }

  get bulk_actions_bar() {
    return this.child({ name: 'SummaryBulkActionsBar' })
  }
}
