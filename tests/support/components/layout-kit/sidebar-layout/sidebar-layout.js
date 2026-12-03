import SidebarLayoutComponent from '@/components/layout-kit/sidebar-layout.vue'
import { Section } from '@tests/support/vtu/section'
import { SIDEBAR_LAYOUT } from './selectors.js'

export class SidebarLayout extends Section {
  static map = SIDEBAR_LAYOUT
  static component = SidebarLayoutComponent

  get sidebar() {
    return this.el('sidebar')
  }

  get main() {
    return this.el('main')
  }
}
