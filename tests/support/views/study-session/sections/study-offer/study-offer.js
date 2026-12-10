import StudyOfferComponent from '@/views/study-session/session-studying/study-offer.vue'
import { Section } from '@tests/support/vtu/section'
import { HandTile } from '../session-hand/session-hand.js'
import { STUDY_OFFER } from './selectors.js'

export class StudyOffer extends Section {
  static map = STUDY_OFFER
  static component = StudyOfferComponent

  get tiles() {
    return this.all('tile')
  }

  get hand_tiles() {
    return HandTile.every(this)
  }
}
