import { openModal } from '@/overlay'

/** Opens the account-access modal. */
export function useAccountAccessClick() {
  async function onAccountAccessClick() {
    await openModal('account-access')
  }

  return { onAccountAccessClick }
}
