import SectionFeaturesComponent from '@/views/welcome/section-features/index.vue'
import SectionHeaderComponent from '@/views/welcome/section-header.vue'
import CommunityCalloutComponent from '@/views/welcome/section-features/community-callout.vue'
import { Section } from '@tests/support/vtu/section'
import { WELCOME_FEATURES } from './selectors.js'

export class SectionFeatures extends Section {
  static map = WELCOME_FEATURES
  static component = SectionFeaturesComponent

  get header() {
    return this.child(SectionHeaderComponent)
  }

  get row() {
    return this.el('row')
  }

  get cards() {
    const root = this.root
    if (!root.exists()) return []

    return root.findAll(`[data-testid^="${this.keyed_testid('card-', '')}"]`)
  }

  card(key) {
    return this.keyed('card-', key)
  }

  get community_callout() {
    return this.child(CommunityCalloutComponent)
  }
}
