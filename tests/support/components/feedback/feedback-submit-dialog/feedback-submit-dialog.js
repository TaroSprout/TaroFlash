import FeedbackSubmitDialogComponent from '@/components/feedback/feedback-submit-dialog.vue'
import { Section } from '@tests/support/vtu/section'
import { FEEDBACK_SUBMIT_DIALOG } from './selectors.js'

export class FeedbackSubmitDialog extends Section {
  static map = FEEDBACK_SUBMIT_DIALOG
  static component = FeedbackSubmitDialogComponent

  get body() {
    return this.el('body')
  }

  get title() {
    return this.el('title')
  }

  get body_input() {
    return this.el('body-input')
  }

  get submit() {
    return this.el('submit')
  }
}
