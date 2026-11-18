import { dialogCardPlacement, useOverlay } from '@/overlay'
import { AccountAccess as AccountAccessModal } from '@/views/settings'

/** Opens the email/password/Google account-access modal from the settings aside. */
export function useAccountAccessModal() {
  const { open } = useOverlay()

  function open_account_access() {
    const placement = dialogCardPlacement('sm')

    return open(AccountAccessModal, { placement })
  }

  return { open: open_account_access }
}
