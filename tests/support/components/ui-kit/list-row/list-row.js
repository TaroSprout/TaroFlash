import UiListRow from '@/components/ui-kit/list-row.vue'
import { Section } from '@tests/support/vtu/section'
import { LIST_ROW } from './selectors.js'

export class ListRow extends Section {
  static map = LIST_ROW
  static component = UiListRow

  get label() {
    return this.el('label')
  }
}
