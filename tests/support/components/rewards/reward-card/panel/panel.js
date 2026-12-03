import RewardCardPanelComponent from '@/components/rewards/reward-card/panel.vue'
import { Section } from '@tests/support/vtu/section'
import { REWARD_CARD_PANEL } from './selectors.js'

export class RewardCardPanel extends Section {
  static map = REWARD_CARD_PANEL
  static component = RewardCardPanelComponent

  get panel() {
    return this.el('panel')
  }

  get medal() {
    return this.el('medal')
  }
}
