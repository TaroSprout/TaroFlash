import ModeStackComponent from '@/views/deck/mode-stack.vue'
import { Section } from '@tests/support/vtu/section'
import { MODE_STACK } from './selectors.js'

export class ModeStack extends Section {
  static map = MODE_STACK
  static component = ModeStackComponent

  get grid_pane() {
    return this.child({ name: 'CardGrid' })
  }

  get editor_pane() {
    return this.child({ name: 'CardEditor' })
  }

  get import_pane() {
    return this.child({ name: 'CardImportPane' })
  }
}
