import DangerDeleteButtonComponent from '@/views/deck-settings/danger-delete-button.vue'
import { Section } from '@tests/support/vtu/section'
import { DANGER_DELETE_BUTTON } from './selectors.js'

export class DangerDeleteButton extends Section {
  static map = DANGER_DELETE_BUTTON
  static component = DangerDeleteButtonComponent
}
