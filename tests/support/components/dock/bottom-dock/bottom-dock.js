import BottomDockComponent from '@/components/dock/bottom-dock.vue'
import { Section } from '@tests/support/vtu/section'
import { Button } from '@tests/support/components/ui-kit/button/button.js'
import { DockKey } from '../dock-key/dock-key.js'
import { BOTTOM_DOCK } from './selectors.js'

export class BottomDock extends Section {
  static map = BOTTOM_DOCK
  static component = BottomDockComponent

  get row() {
    return this.el('row')
  }

  get slots() {
    return this.all('slot')
  }

  get keys() {
    return this.each('slot', DockKey)
  }

  get button_labels() {
    return new Button(this, { rootless: true }).labels
  }
}
