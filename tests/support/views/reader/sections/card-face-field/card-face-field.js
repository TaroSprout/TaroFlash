import CardFaceFieldComponent from '@/views/reader/term-popover/card-face-field.vue'
import { Section } from '@tests/support/vtu/section'
import { CardFace } from '@tests/support/components/card/card-face/card-face'
import { TextEditor } from '@tests/support/components/card/text-editor/text-editor'
import { CARD_FACE_FIELD } from './selectors.js'

export class CardFaceField extends Section {
  static map = CARD_FACE_FIELD
  static component = CardFaceFieldComponent

  get front() {
    return new CardFace(this).front
  }

  get back() {
    return new CardFace(this).back
  }

  get front_editor() {
    return new TextEditor(() => this.front, { rootless: true }).editable
  }

  get editor() {
    return new TextEditor(this, { rootless: true }).editable
  }
}
