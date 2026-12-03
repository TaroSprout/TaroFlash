import DangerResetButtonComponent from '@/views/deck-settings/danger-reset-button.vue'
import { Section } from '@tests/support/vtu/section'
import { DANGER_RESET_BUTTON } from './selectors.js'

export class DangerResetButton extends Section {
  static map = DANGER_RESET_BUTTON
  static component = DangerResetButtonComponent
}
