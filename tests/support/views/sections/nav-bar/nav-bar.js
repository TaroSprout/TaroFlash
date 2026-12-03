import NavBarComponent from '@/views/app-shell/nav-bar/index.vue'
import BackKey from '@/components/dock/back-key.vue'
import UiIcon from '@/components/ui-kit/icon.vue'
import { Section } from '@tests/support/vtu/section'
import { NAV_BAR, NAV_BAR_CONTAINER } from './selectors.js'

export class NavBarContainer extends Section {
  static map = NAV_BAR_CONTAINER
}

export class NavBar extends Section {
  static map = NAV_BAR
  static component = NavBarComponent

  get container() {
    return new NavBarContainer(this.scope)
  }

  get overscroll_fill() {
    return this.outer('overscroll-fill')
  }

  get logo_lockup() {
    return this.el('logo-lockup')
  }

  get logo_lockup_contents() {
    return this.logo_lockup.findAll(':scope > *')
  }

  get logo() {
    return this.child(UiIcon)
  }

  get back_key() {
    return this.child(BackKey)
  }
}
