import AccountAccessModalComponent from '@/views/settings/account-access/index.vue'
import AccountAccessContentComponent from '@/views/settings/account-access/account-access-content.vue'
import { Section } from '@tests/support/vtu/section'
import { DialogCardHeader } from '@tests/support/components/layout-kit/dialog-card/dialog-card-header/dialog-card-header.js'
import { ACCOUNT_ACCESS_MODAL, ACCOUNT_ACCESS_MODAL_CARD } from './selectors.js'

class AccountAccessModalCard extends Section {
  static map = ACCOUNT_ACCESS_MODAL_CARD

  get close() {
    return this.el('close')
  }
}

export class AccountAccessModal extends Section {
  static map = ACCOUNT_ACCESS_MODAL
  static component = AccountAccessModalComponent

  get back() {
    return this.el('back')
  }

  get close() {
    return new AccountAccessModalCard(this).close
  }

  get header() {
    return new DialogCardHeader(this)
  }

  get content() {
    return this.child(AccountAccessContentComponent)
  }
}
