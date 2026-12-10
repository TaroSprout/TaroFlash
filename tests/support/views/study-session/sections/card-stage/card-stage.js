import CardStageComponent from '@/views/study-session/session-studying/card/card-stage.vue'
import { Section } from '@tests/support/vtu/section'
import { CARD_STAGE } from './selectors.js'

export class CardStage extends Section {
  static map = CARD_STAGE
  static component = CardStageComponent

  get container() {
    return this.el('container')
  }

  get preview() {
    return this.el('preview')
  }

  get deal() {
    return this.el('deal')
  }

  get stow() {
    return this.el('stow')
  }

  get study_card() {
    return this.child({ name: 'StudyCard' })
  }

  get study_card_edit() {
    return this.child({ name: 'StudyCardEdit' })
  }

  get preview_card() {
    return this.child({ name: 'Card' })
  }
}
