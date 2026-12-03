import UiTabs from '@/components/ui-kit/tabs.vue'
import { Section } from '@tests/support/vtu/section'
import { TABS } from './selectors.js'

export class Tabs extends Section {
  static map = TABS
  static component = UiTabs

  get tabs() {
    return this.all('tab')
  }
}
