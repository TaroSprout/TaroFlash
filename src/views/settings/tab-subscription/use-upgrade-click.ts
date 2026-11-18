import { useSubscriptionActions } from '@/composables/member'

/** Opens the upgrade flow. */
export function useUpgradeClick() {
  const actions = useSubscriptionActions()

  async function onUpgradeClick() {
    await actions.onUpgrade()
  }

  return { ...actions, onUpgradeClick }
}
