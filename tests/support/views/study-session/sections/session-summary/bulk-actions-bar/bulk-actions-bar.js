import BulkActionsBarComponent from '@/views/study-session/session-summary/bulk-actions-bar.vue'
import UiButton from '@/components/ui-kit/button/index.vue'
import UiTag from '@/components/ui-kit/tag.vue'
import { Section } from '@tests/support/vtu/section'
import { Tooltip } from '@tests/support/components/ui-kit/tooltip/tooltip.js'
import { BULK_ACTIONS_BAR } from './selectors.js'

export class BulkActionsBar extends Section {
  static map = BULK_ACTIONS_BAR
  static component = BulkActionsBarComponent

  get bar() {
    return this.el('bulk-actions')
  }

  get select_all() {
    return this.el('bulk-actions-select-all')
  }

  get move() {
    return this.el('bulk-actions-move')
  }

  get delete() {
    return this.el('bulk-actions-delete')
  }

  get buttons() {
    return this.children(UiButton)
  }

  get tags() {
    return this.children(UiTag)
  }

  get tooltip() {
    return Tooltip.shown()
  }
}
