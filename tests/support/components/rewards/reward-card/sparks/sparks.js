import RewardCardSparksComponent from '@/components/rewards/reward-card/sparks.vue'
import { Section } from '@tests/support/vtu/section'
import { REWARD_CARD_SPARKS } from './selectors.js'

export class RewardCardSparks extends Section {
  static map = REWARD_CARD_SPARKS
  static component = RewardCardSparksComponent

  get sparks() {
    return this.el('sparks')
  }

  get spark_list() {
    return this.all('spark')
  }
}
