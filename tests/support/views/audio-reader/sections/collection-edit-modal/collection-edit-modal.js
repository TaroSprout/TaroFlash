import CollectionEditComponent from '@/views/audio-reader/collection-edit-modal.vue'
import { Section } from '@tests/support/vtu/section'
import { LessonCard } from '../lesson-card/lesson-card.js'
import { COLLECTION_EDIT } from './selectors.js'

export class CollectionEditModal extends Section {
  static map = COLLECTION_EDIT
  static component = CollectionEditComponent

  get upload() {
    return this.el('upload')
  }

  get empty() {
    return this.el('empty')
  }

  get list() {
    return this.el('list')
  }

  get danger_zone() {
    return this.el('danger-zone')
  }

  get delete() {
    return this.el('delete')
  }

  get lesson_card() {
    return new LessonCard(this)
  }

  get lesson_cards() {
    return LessonCard.every(this)
  }
}
