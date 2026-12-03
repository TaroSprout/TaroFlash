import CollectionCreateComponent from '@/views/audio-reader/collection-create-modal.vue'
import { Section } from '@tests/support/vtu/section'
import { COLLECTION_CREATE } from './selectors.js'

export class CollectionCreateModal extends Section {
  static map = COLLECTION_CREATE
  static component = CollectionCreateComponent

  get title() {
    return this.el('title')
  }

  get error() {
    return this.el('error')
  }

  get actions() {
    return this.el('actions')
  }

  get action_buttons() {
    return this.actions.findAllComponents({ name: 'UiButton' })
  }
}
