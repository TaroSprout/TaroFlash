import SessionStudyingComponent from '@/views/study-session/session-studying/index.vue'
import { Section } from '@tests/support/vtu/section'
import { StudyCardScore } from '../study-card-score/study-card-score.js'
import { StudyLoadout } from '../study-loadout/study-loadout.js'
import { StudyOffer } from '../study-offer/study-offer.js'
import { HandPouchList } from '../session-hand/session-hand.js'
import { SESSION_FLASHCARD, SESSION_STUDYING, SESSION_STUDYING_MAIN } from './selectors.js'

export class SessionStudyingMain extends Section {
  static map = SESSION_STUDYING_MAIN
}

export class SessionFlashcard extends Section {
  static map = SESSION_FLASHCARD
}

export class SessionStudying extends Section {
  static map = SESSION_STUDYING
  static component = SessionStudyingComponent

  get flashcard() {
    return new SessionFlashcard(this).root
  }

  get foot() {
    return this.el('foot')
  }

  get main() {
    return new SessionStudyingMain(this).root
  }

  get card_stage() {
    return this.root.findComponent({ name: 'CardStage' })
  }

  get card_score() {
    return new StudyCardScore(this)
  }

  get loadout() {
    return new StudyLoadout(this)
  }

  get offer() {
    return new StudyOffer(this)
  }

  get pouch_list() {
    return new HandPouchList(this)
  }
}
