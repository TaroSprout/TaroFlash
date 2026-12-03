import SuccessPanelComponent from '@/views/settings/account-access/success-panel.vue'
import UiIcon from '@/components/ui-kit/icon.vue'
import { Section } from '@tests/support/vtu/section'
import { SUCCESS_PANEL } from './selectors.js'

export class SuccessPanel extends Section {
  static map = SUCCESS_PANEL
  static component = SuccessPanelComponent

  get icon() {
    return this.child(UiIcon)
  }

  get close() {
    return this.el('close')
  }
}
