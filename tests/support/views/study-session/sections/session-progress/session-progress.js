import SessionProgressComponent from '@/views/study-session/session-studying/session-progress.vue'
import { Section } from '@tests/support/vtu/section'
import { SESSION_PROGRESS } from './selectors.js'

export class SessionProgress extends Section {
  static map = SESSION_PROGRESS
  static component = SessionProgressComponent

  get progress() {
    return this.el('progress')
  }

  get save_status() {
    return this.el('save-status')
  }

  get studying_count() {
    return this.el('studying-count')
  }

  get progress_bar() {
    return this.child({ name: 'UiProgressBar' })
  }

  get icon() {
    return this.child({ name: 'UiIcon' })
  }
}
