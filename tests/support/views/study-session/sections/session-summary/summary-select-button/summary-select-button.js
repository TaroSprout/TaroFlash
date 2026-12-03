import SummarySelectButtonComponent from '@/views/study-session/session-summary/summary-select-button.vue'
import { Section } from '@tests/support/vtu/section'
import { Tooltip } from '@tests/support/components/ui-kit/tooltip/tooltip.js'
import { SUMMARY_SELECT_BUTTON } from './selectors.js'

export class SummarySelectButton extends Section {
  static map = SUMMARY_SELECT_BUTTON
  static component = SummarySelectButtonComponent

  get button() {
    return this.el('select-button')
  }

  get tooltip() {
    return Tooltip.shown()
  }
}
