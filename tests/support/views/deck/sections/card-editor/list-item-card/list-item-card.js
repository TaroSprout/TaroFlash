import ListItemCardComponent from '@/views/deck/card-editor/list-item-card.vue'
import FaceEditorComponent from '@/components/card/face-editor.vue'
import { Section } from '@tests/support/vtu/section'
import { FACE_INPUT, LIST_ITEM_CARD } from './selectors.js'

class FaceInput extends Section {
  static map = FACE_INPUT
}

export class ListItemCard extends Section {
  static map = LIST_ITEM_CARD
  static component = ListItemCardComponent

  get front_input() {
    return new FaceInput(this).root
  }

  get back_input() {
    return new FaceInput(this, { block: 'back-input' }).root
  }

  get face_editors() {
    return this.children(FaceEditorComponent)
  }
}
