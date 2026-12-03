import RoleEditorComponent from '@/views/admin/color-page/role-editor.vue'
import UiSelectMenu from '@/components/ui-kit/select-menu.vue'
import { Section } from '@tests/support/vtu/section'
import { ROLE_EDITOR } from './selectors.js'

export class RoleEditor extends Section {
  static map = ROLE_EDITOR
  static component = RoleEditorComponent

  static shown() {
    return new RoleEditor(null, { from_body: true })
  }

  get heading() {
    return this.root.find('h2')
  }

  get wcag() {
    return this.el('wcag')
  }

  get lighter() {
    return this.el('lighter')
  }

  get darker() {
    return this.el('darker')
  }

  get mint_darker() {
    return this.el('mint-darker')
  }

  get select_menu() {
    return this.child(UiSelectMenu)
  }
}
