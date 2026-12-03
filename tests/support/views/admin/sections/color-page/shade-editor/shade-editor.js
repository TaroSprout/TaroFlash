import ShadeEditorComponent from '@/views/admin/color-page/shade-editor.vue'
import { Section } from '@tests/support/vtu/section'
import { SHADE_EDITOR } from './selectors.js'

export class ShadeEditor extends Section {
  static map = SHADE_EDITOR
  static component = ShadeEditorComponent

  static shown() {
    return new ShadeEditor(null, { from_body: true })
  }

  get name_input() {
    const name = this.el('name')
    if (!name.exists()) return name

    return name.find('input')
  }

  get bindings() {
    return this.el('bindings')
  }

  get bindings_list() {
    return this.bindings.find('ul')
  }

  get binding_rows() {
    return this.bindings_list.findAll('li')
  }

  get unused() {
    return this.el('unused')
  }
}
