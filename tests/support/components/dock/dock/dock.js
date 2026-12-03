import DockComponent from '@/components/dock/dock.vue'
import BottomDockComponent from '@/components/dock/bottom-dock.vue'
import SideDockComponent from '@/components/dock/side-dock.vue'
import { Section } from '@tests/support/vtu/section'
import { SideDock } from '../side-dock/side-dock.js'
import { DOCK } from './selectors.js'

export class Dock extends Section {
  static map = DOCK
  static component = DockComponent

  get bottom_dock() {
    return this.child(BottomDockComponent)
  }

  get side_dock() {
    return this.child(SideDockComponent)
  }

  get side_phone_content() {
    return new SideDock(this).slot_content
  }
}
