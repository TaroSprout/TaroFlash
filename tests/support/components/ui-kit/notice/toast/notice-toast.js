import UiNoticeToast from '@/components/ui-kit/notice/toast.vue'
import { Section } from '@tests/support/vtu/section'
import { NOTICE_TOAST } from './selectors.js'

export class NoticeToast extends Section {
  static map = NOTICE_TOAST
  static component = UiNoticeToast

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
