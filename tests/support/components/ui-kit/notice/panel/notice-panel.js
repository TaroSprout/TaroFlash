import UiNoticePanel from '@/components/ui-kit/notice/panel.vue'
import { Section } from '@tests/support/vtu/section'
import { mountComponent } from '@tests/support/vtu/mount'
import { NOTICE_PANEL } from './selectors.js'

export class NoticePanel extends Section {
  static map = NOTICE_PANEL
  static component = UiNoticePanel

  static mount_within(Host, options) {
    const wrapper = mountComponent(Host, options)
    const section = new this(wrapper)
    section.wrapper = wrapper

    return section
  }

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
