import GeneralSectionComponent from '@/views/deck-settings/tab-review-pacing/general-section.vue'
import { Section } from '@tests/support/vtu/section'
import UiToggle from '@/components/ui-kit/toggle.vue'
import { GENERAL_SECTION } from './selectors.js'

export class GeneralSection extends Section {
  static map = GENERAL_SECTION
  static component = GeneralSectionComponent

  get starting_side() {
    return this.el('starting-side')
  }

  get starting_side_options() {
    return this.el('starting-side-options')
  }

  get toggle() {
    return this.child(UiToggle)
  }
}
