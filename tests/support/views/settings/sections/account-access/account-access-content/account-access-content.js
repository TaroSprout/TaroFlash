import AccountAccessContentComponent from '@/views/settings/account-access/account-access-content.vue'
import AccountAccessMenuComponent from '@/views/settings/account-access/account-access-menu.vue'
import EmailSectionComponent from '@/views/settings/account-access/email-section.vue'
import PasswordSectionComponent from '@/views/settings/account-access/password-section.vue'
import { Section } from '@tests/support/vtu/section'
import { SuccessPanel } from '../success-panel/success-panel.js'
import { ACCOUNT_ACCESS_CONTENT, ACCOUNT_ACCESS_CONTENT_PAGES } from './selectors.js'

export class AccountAccessContentPages extends Section {
  static map = ACCOUNT_ACCESS_CONTENT_PAGES

  get email_pending() {
    return this.el('email-pending')
  }

  get password_success() {
    return this.el('password-success')
  }
}

export class AccountAccessContent extends Section {
  static map = ACCOUNT_ACCESS_CONTENT
  static component = AccountAccessContentComponent

  get pages() {
    return new AccountAccessContentPages(this)
  }

  get email_pending() {
    return this.pages.email_pending
  }

  get email_pending_panel() {
    return new SuccessPanel(() => this.email_pending)
  }

  get password_success() {
    return this.pages.password_success
  }

  get password_success_panel() {
    return new SuccessPanel(() => this.password_success)
  }

  get menu() {
    return this.child(AccountAccessMenuComponent)
  }

  get email_section() {
    return this.child(EmailSectionComponent)
  }

  get password_section() {
    return this.child(PasswordSectionComponent)
  }
}
