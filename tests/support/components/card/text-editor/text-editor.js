import TextEditorComponent from '@/components/card/text-editor.vue'
import { Section } from '@tests/support/vtu/section'
import { TEXT_EDITOR, TEXT_EDITOR_CONTAINER } from './selectors.js'

class TextEditorEditable extends Section {
  static map = TEXT_EDITOR
}

export class TextEditor extends Section {
  static map = TEXT_EDITOR_CONTAINER
  static component = TextEditorComponent

  get container() {
    return this.root
  }

  get editable() {
    return new TextEditorEditable(this).root
  }

  get placeholder() {
    return new TextEditorEditable(this).outer('placeholder')
  }
}
