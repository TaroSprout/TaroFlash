import AppFrameComponent from '@/layout-context/app-frame.vue'
import { Section } from '@tests/support/vtu/section'
import { APP_FRAME } from './selectors.js'

export class AppFrame extends Section {
  static map = APP_FRAME
  static component = AppFrameComponent

  get column() {
    return this.el('column')
  }
}
