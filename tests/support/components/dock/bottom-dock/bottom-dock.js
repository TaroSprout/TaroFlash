import BottomDockComponent from '@/components/dock/bottom-dock.vue'
import { Section } from '@tests/support/vtu/section'
import { ButtonParts, DockKey } from '../dock-key/dock-key.js'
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
    return new ButtonParts(this).labels
  }
}
