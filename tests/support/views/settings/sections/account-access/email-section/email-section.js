import EmailSectionComponent from '@/views/settings/account-access/email-section.vue'
import UiTooltip from '@/components/ui-kit/tooltip.vue'
import { Section } from '@tests/support/vtu/section'
import { AccountAccessContentPages } from '../account-access-content/account-access-content.js'
import { EMAIL_SECTION } from './selectors.js'

export class EmailSection extends Section {
  static map = EMAIL_SECTION
  static component = EmailSectionComponent

  get section() {
    return this.el('email-section')
  }

  get email_input() {
    return this.el('email-input')
  }

  get email_field() {
    return this.email_input.find('input')
  }

  get email_tooltip() {
    return this.email_input.findComponent(UiTooltip)
  }

  get submit() {
    return this.el('email-submit')
  }

  get form() {
    return this.root.find('form')
  }

  get pending_panel() {
    return new AccountAccessContentPages(this).email_pending
  }
}
