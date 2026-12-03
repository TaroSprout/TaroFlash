import SessionStudyingComponent from '@/views/study-session/session-studying/index.vue'
import { Section } from '@tests/support/vtu/section'
import { SESSION_FLASHCARD, SESSION_STUDYING_MAIN } from './selectors.js'

export class SessionStudyingMain extends Section {
  static map = SESSION_STUDYING_MAIN
}

export class SessionStudying extends Section {
  static map = SESSION_FLASHCARD
  static component = SessionStudyingComponent

  get main() {
    return new SessionStudyingMain(this).root
  }

  get card_stage() {
    return this.root.findComponent({ name: 'CardStage' })
  }
}
