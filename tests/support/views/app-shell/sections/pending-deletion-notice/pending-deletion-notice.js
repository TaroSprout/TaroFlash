import PendingDeletionNoticeComponent from '@/views/app-shell/pending-deletion-notice.vue'
import UiButton from '@/components/ui-kit/button/index.vue'
import { Section } from '@tests/support/vtu/section'
import { NoticePanel } from '@tests/support/components/ui-kit/notice/panel/notice-panel'
import { NoticeToast } from '@tests/support/components/ui-kit/notice/toast/notice-toast'
import { PENDING_DELETION_NOTICE } from './selectors.js'

export class PendingDeletionNotice extends Section {
  static map = PENDING_DELETION_NOTICE
  static component = PendingDeletionNoticeComponent

  get panel() {
    return new NoticePanel(null, { from_body: true })
  }

  get panels() {
    return NoticePanel.every(null, { from_body: true })
  }

  get action_buttons() {
    const actions = this.panel.actions
    if (!actions.exists()) return []

    return this.children(UiButton).filter((button) => actions.element.contains(button.element))
  }

  get toast_bodies() {
    return new NoticeToast(this, { rootless: true }).all('body')
  }
}
