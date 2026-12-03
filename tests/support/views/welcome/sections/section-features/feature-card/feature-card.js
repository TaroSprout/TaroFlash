import FeatureCardComponent from '@/views/welcome/section-features/feature-card.vue'
import { Section } from '@tests/support/vtu/section'
import { FEATURE_CARD } from './selectors.js'

export class FeatureCard extends Section {
  static map = FEATURE_CARD
  static component = FeatureCardComponent

  get face() {
    return this.el('face')
  }

  get icon() {
    return this.el('icon')
  }
}
