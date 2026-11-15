import { dialogCardPlacement } from '@/components/layout-kit/dialog-card/placement'
import { useOverlay } from '@/overlay'
import AccountAccessModal from '@/views/settings/account-access/index.vue'

/** Opens the email/password/Google account-access modal from the settings aside. */
export function useAccountAccessModal() {
  const { open } = useOverlay()

  function open_account_access() {
    const placement = dialogCardPlacement('sm')

    return open(AccountAccessModal, { placement })
  }

  return { open: open_account_access }
}
