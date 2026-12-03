import CollectionCardComponent from '@/views/audio-reader/collection-card.vue'
import { Section } from '@tests/support/vtu/section'
import { COLLECTION_CARD } from './selectors.js'

export class CollectionCard extends Section {
  static map = COLLECTION_CARD
  static component = CollectionCardComponent

  get open() {
    return this.el('open')
  }

  get title() {
    return this.el('title')
  }

  get count() {
    return this.el('count')
  }

  get date() {
    return this.el('date')
  }

  get edit() {
    return this.el('edit')
  }
}
