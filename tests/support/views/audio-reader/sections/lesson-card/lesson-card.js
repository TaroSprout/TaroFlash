import LessonCardComponent from '@/views/audio-reader/lesson-card.vue'
import { Section } from '@tests/support/vtu/section'
import { LESSON_CARD } from './selectors.js'

export class LessonCard extends Section {
  static map = LESSON_CARD
  static component = LessonCardComponent

  get open() {
    return this.el('open')
  }

  get icon() {
    return this.el('icon')
  }

  get title() {
    return this.el('title')
  }

  get date() {
    return this.el('date')
  }

  get status() {
    return this.el('status')
  }

  get readable_hint() {
    return this.el('readable-hint')
  }

  get retry() {
    return this.el('retry')
  }

  get delete() {
    return this.el('delete')
  }
}
