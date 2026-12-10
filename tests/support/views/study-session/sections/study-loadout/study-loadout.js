import StudyLoadoutComponent from '@/views/study-session/session-studying/study-loadout.vue'
import { FortuneMark } from '@/components/items'
import { Section } from '@tests/support/vtu/section'
import { PowerupCard } from '@tests/support/components/items/powerup-card/powerup-card.js'
import { STUDY_LOADOUT } from './selectors.js'

export class StudyLoadout extends Section {
  static map = STUDY_LOADOUT
  static component = StudyLoadoutComponent

  get cards() {
    return this.all('card')
  }

  get floaters() {
    return this.all('floater')
  }

  card(index) {
    return new PowerupCard(() => this.cards[index])
  }

  floater_mark(index) {
    return this.floaters[index].findComponent(FortuneMark)
  }
}
