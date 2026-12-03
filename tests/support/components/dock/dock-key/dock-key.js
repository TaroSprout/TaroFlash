import DockKeyComponent from '@/components/dock/dock-key.vue'
import UiIcon from '@/components/ui-kit/icon.vue'
import { Section } from '@tests/support/vtu/section'
import { Button } from '@tests/support/components/ui-kit/button/button.js'
import { DropdownButton } from '@tests/support/components/ui-kit/dropdown-button/dropdown-button.js'
import { DOCK_KEY } from './selectors.js'

export class DockKey extends Section {
  static map = DOCK_KEY
  static component = DockKeyComponent

  get button() {
    return this.root
  }

  get face() {
    return new Button(this, { rootless: true })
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
