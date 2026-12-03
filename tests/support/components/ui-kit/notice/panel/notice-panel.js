import UiNoticePanel from '@/components/ui-kit/notice/panel.vue'
import { Section } from '@tests/support/vtu/section'
import { NOTICE_PANEL } from './selectors.js'

export class NoticePanel extends Section {
  static map = NOTICE_PANEL
  static component = UiNoticePanel

  static in_layer(layer) {
    return new NoticePanel(layer)
  }

  get close() {
    return this.el('close')
  }

  get body() {
    return this.el('body')
  }

  get actions() {
    return this.el('actions')
  }

  get action_buttons() {
    return this.actions.findAll('button')
  }
}
