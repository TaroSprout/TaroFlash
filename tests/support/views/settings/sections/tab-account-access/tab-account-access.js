import TabAccountAccessComponent from '@/views/settings/tab-account-access/index.vue'
import AccountAccessContentComponent from '@/views/settings/account-access/account-access-content.vue'
import { Section } from '@tests/support/vtu/section'
import { TAB_ACCOUNT_ACCESS } from './selectors.js'

export class TabAccountAccess extends Section {
  static map = TAB_ACCOUNT_ACCESS
  static component = TabAccountAccessComponent

  get content() {
    return this.child(AccountAccessContentComponent)
  }
}
