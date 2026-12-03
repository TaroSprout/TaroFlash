import AudioReaderSectionComponent from '@/views/dashboard/audio-reader-section.vue'
import { Section } from '@tests/support/vtu/section'
import { CollectionCard } from '@tests/support/views/audio-reader/sections/collection-card/collection-card.js'
import { AUDIO_READER_SECTION } from './selectors.js'

export class AudioReaderSection extends Section {
  static map = AUDIO_READER_SECTION
  static component = AudioReaderSectionComponent

  get new() {
    return this.el('new')
  }

  get empty() {
    return this.el('empty')
  }

  get list() {
    return this.el('list')
  }

  get collection_card() {
    return new CollectionCard(this)
  }

  get collection_cards() {
    return CollectionCard.every(this)
  }
}
