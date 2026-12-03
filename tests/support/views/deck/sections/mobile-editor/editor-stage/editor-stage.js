import EditorStageComponent from '@/views/deck/mobile-editor/editor-stage.vue'
import { FaceEditor } from '@/components/card'
import { Section } from '@tests/support/vtu/section'
import { MOBILE_CARD_EDITOR_STAGE } from './selectors.js'

export class MobileCardEditorStage extends Section {
  static map = MOBILE_CARD_EDITOR_STAGE
  static component = EditorStageComponent

  get stage() {
    return this.el('stage')
  }

  get face_editor() {
    return this.child(FaceEditor)
  }
}
