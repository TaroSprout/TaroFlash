import SectionRoadmapComponent from '@/views/welcome/section-roadmap/index.vue'
import UiOptionsPanel from '@/components/ui-kit/options-panel/index.vue'
import { Section } from '@tests/support/vtu/section'
import { OptionsPanel } from '@tests/support/components/ui-kit/options-panel/options-panel'
import { WELCOME_ROADMAP } from './selectors.js'

export class SectionRoadmap extends Section {
  static map = WELCOME_ROADMAP
  static component = SectionRoadmapComponent

  get panel() {
    return this.el('panel')
  }

  get list() {
    return new OptionsPanel(() => this.el('list'), { rootless: true })
  }

  get options_panel() {
    return this.child(UiOptionsPanel)
  }
}
