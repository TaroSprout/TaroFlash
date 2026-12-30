import { gsap } from 'gsap'
import FlashcardComponent from '@/game/components/flashcard.vue'
import { Section } from '@tests/support/vtu/section'
import { FLASHCARD } from './selectors.js'

export class Flashcard extends Section {
  static map = FLASHCARD
  static component = FlashcardComponent

  get prompt() {
    return this.keyed('', 'prompt')
  }

  get answer() {
    return this.keyed('', 'answer')
  }

  turns_of(face) {
    return gsap.getTweensOf(face.element)
  }
}
