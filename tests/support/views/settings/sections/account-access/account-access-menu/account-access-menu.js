import AccountAccessMenuComponent from '@/views/settings/account-access/account-access-menu.vue'
import UiIcon from '@/components/ui-kit/icon.vue'
import { Section } from '@tests/support/vtu/section'
import { OptionsPanel } from '@tests/support/components/ui-kit/options-panel/options-panel.js'
import { OPTIONS_PANEL } from '@tests/support/components/ui-kit/options-panel/selectors.js'
import { ACCOUNT_ACCESS_MENU } from './selectors.js'

class MenuOptions extends OptionsPanel {
  static map = { ...OPTIONS_PANEL, rootless: true }
}

export class AccountAccessMenu extends Section {
  static map = ACCOUNT_ACCESS_MENU
  static component = AccountAccessMenuComponent

  get menu() {
    return this.el('menu')
  }

  get description() {
    return this.el('description')
  }

  get google_button() {
    return this.el('google-button')
  }

  get google_button_icons() {
    return this.google_button.findAllComponents(UiIcon)
  }

  get options() {
    return new MenuOptions(this)
  }
}
