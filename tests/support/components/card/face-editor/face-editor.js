import CardComponent from '@/components/card/index.vue'
import FaceEditorComponent from '@/components/card/face-editor.vue'
import TextEditorComponent from '@/components/card/text-editor.vue'
import { Section } from '@tests/support/vtu/section'
import { FACE_EDITOR } from './selectors.js'

export class FaceEditor extends Section {
  static map = FACE_EDITOR
  static component = FaceEditorComponent

  get input() {
    return this.el('input')
  }

  get card() {
    return this.child(CardComponent)
  }

  get text_editor() {
    return this.child(TextEditorComponent)
  }

  slotted(testid) {
    return this.root.find(`[data-testid="${testid}"]`)
  }
}
