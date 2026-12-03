import TabReviewPacingComponent from '@/views/deck-settings/tab-review-pacing/index.vue'
import { Section } from '@tests/support/vtu/section'
import GeneralSectionComponent from '@/views/deck-settings/tab-review-pacing/general-section.vue'
import LimitsSectionComponent from '@/views/deck-settings/tab-review-pacing/limits-section.vue'
import PresetHeaderComponent from '@/views/deck-settings/tab-review-pacing/preset-header.vue'
import { LimitsSection } from './limits-section/limits-section.js'
import { PresetChip } from './preset-chip/preset-chip.js'
import { PresetHeader } from './preset-header/preset-header.js'
import { TAB_REVIEW_PACING } from './selectors.js'

export class TabReviewPacing extends Section {
  static map = TAB_REVIEW_PACING
  static component = TabReviewPacingComponent

  get columns() {
    return this.el('columns')
  }

  get deck_column() {
    return this.el('deck-column')
  }

  get scheduling_column() {
    return this.el('scheduling-column')
  }

  get in_deck_column() {
    return new TabReviewPacing(() => this.deck_column, { rootless: true })
  }

  get general_section() {
    return this.child(GeneralSectionComponent)
  }

  get limits_section_component() {
    return this.child(LimitsSectionComponent)
  }

  get preset_header_component() {
    return this.child(PresetHeaderComponent)
  }

  get preset_header() {
    return new PresetHeader(this)
  }

  get preset_chip() {
    return new PresetChip(this)
  }

  get limits_section() {
    return new LimitsSection(this)
  }
}
