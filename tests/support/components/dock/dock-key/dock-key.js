import DockKeyComponent from '@/components/dock/dock-key.vue'
import { Section } from '@tests/support/vtu/section'
import { DOCK_KEY } from './selectors.js'

export class DockKey extends Section {
  static map = DOCK_KEY
  static component = DockKeyComponent

  get anchor() {
    return this.el('anchor')
  }

  get more() {
    return this.el('more')
  }
}
