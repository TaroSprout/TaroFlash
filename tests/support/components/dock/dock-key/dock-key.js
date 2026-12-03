import DockKeyComponent from '@/components/dock/dock-key.vue'
import UiIcon from '@/components/ui-kit/icon.vue'
import { Section } from '@tests/support/vtu/section'
import { BUTTON } from '@tests/support/components/ui-kit/button/selectors.js'
import { DropdownButton } from '@tests/support/components/ui-kit/dropdown-button/dropdown-button.js'
import { DOCK_KEY } from './selectors.js'

export class ButtonParts extends Section {
  static map = { ...BUTTON, rootless: true }

  get content() {
    return this.el('content')
  }

  get label() {
    return this.el('label')
  }

  get labels() {
    return this.all('label')
  }

  get badge() {
    return this.el('badge')
  }

  get badge_overflow() {
    return this.el('badge-overflow')
  }
}

export class DockKey extends Section {
  static map = DOCK_KEY
  static component = DockKeyComponent

  get button() {
    return this.root
  }

  get face() {
    return new ButtonParts(this)
  }

  get icon() {
    return this.child(UiIcon)
  }

  get anchor() {
    return this.outer('anchor')
  }

  get anchor_button() {
    return new DockKey(() => this.anchor).button
  }

  get more() {
    return this.outer('more')
  }

  get more_trigger() {
    return new DropdownButton(() => this.more).button
  }

  get more_options() {
    return new DropdownButton(null, { from_body: true }).options
  }
}
