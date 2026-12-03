import RewardCardComponent from '@/components/rewards/reward-card/index.vue'
import UiFinishLayer from '@/components/ui-kit/finish-layer/index.vue'
import { Section } from '@tests/support/vtu/section'
import { FinishLayer } from '@tests/support/components/ui-kit/finish-layer/face/face.js'
import { RewardCardPanel } from './panel/panel.js'
import { RewardCardSparks } from './sparks/sparks.js'
import { REWARD_CARD } from './selectors.js'

class FaceFinishLayer extends FinishLayer {
  static map = { ...FinishLayer.map, rootless: true }
}

export class RewardCard extends Section {
  static map = REWARD_CARD
  static component = RewardCardComponent

  get face() {
    return this.el('face')
  }

  get pattern() {
    return this.el('pattern')
  }

  get index_top() {
    return this.el('index-top')
  }

  get index_bottom() {
    return this.el('index-bottom')
  }

  get finish_layer() {
    return this.child(UiFinishLayer)
  }

  get finish() {
    return new FaceFinishLayer(() => this.face)
  }

  get ground_pattern() {
    return new RewardCard(() => this.finish.ground).pattern
  }

  get panel() {
    return new RewardCardPanel(this).panel
  }

  get sparks() {
    return new RewardCardSparks(this).sparks
  }

  get spark_list() {
    return new RewardCardSparks(this).spark_list
  }

  get face_sparks() {
    return new RewardCardSparks(() => this.face).sparks
  }
}
