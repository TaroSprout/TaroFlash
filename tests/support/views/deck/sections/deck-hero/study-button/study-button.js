import StudyButtonComponent from '@/views/deck/deck-hero/study-button.vue'
import { Section } from '@tests/support/vtu/section'
import { DECK_HERO_STUDY_BUTTON } from './selectors.js'

export class DeckHeroStudyButton extends Section {
  static map = DECK_HERO_STUDY_BUTTON
  static component = StudyButtonComponent

  get study_button() {
    return this.el('study-button')
  }
}
