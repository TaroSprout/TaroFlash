import SessionSummaryComponent from '@/views/study-session/session-summary/index.vue'
import { Section } from '@tests/support/vtu/section'
import { SESSION_SUMMARY } from './selectors.js'

export class SessionSummary extends Section {
  static map = SESSION_SUMMARY
  static component = SessionSummaryComponent

  get close() {
    return this.el('close')
  }
}
