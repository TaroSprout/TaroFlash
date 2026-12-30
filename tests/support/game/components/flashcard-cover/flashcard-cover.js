import FlashcardCoverComponent from '@/game/components/flashcard-cover/index.vue'
import { Section } from '@tests/support/vtu/section'
import { FLASHCARD_COVER } from './selectors.js'

export class FlashcardCover extends Section {
  static map = FLASHCARD_COVER
  static component = FlashcardCoverComponent

  get face() {
    return this.el('face')
  }
}
