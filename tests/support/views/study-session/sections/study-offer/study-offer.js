import StudyOfferComponent from '@/views/study-session/session-studying/study-offer.vue'
import { Section } from '@tests/support/vtu/section'
import { Button } from '@tests/support/components/ui-kit/button/button.js'
import { HandTile } from '../session-hand/session-hand.js'
import { STUDY_OFFER } from './selectors.js'

export class StudyOffer extends Section {
  static map = STUDY_OFFER
  static component = StudyOfferComponent

  get cards() {
    return this.all('card')
  }

  get tiles() {
    return this.all('tile')
  }

  get choose() {
    return this.el('choose')
  }

  get choose_button() {
    return new Button(this, { root: 'study-offer__choose' })
  }

  get hand_tiles() {
    return HandTile.every(this)
  }
}
