import DangerDeleteAccountButtonComponent from '@/views/settings/danger-delete-account-button.vue'
import { Section } from '@tests/support/vtu/section'
import { DANGER_DELETE_ACCOUNT_BUTTON } from './selectors.js'

export class DangerDeleteAccountButton extends Section {
  static map = DANGER_DELETE_ACCOUNT_BUTTON
  static component = DangerDeleteAccountButtonComponent
}
