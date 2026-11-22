import { ref, type InjectionKey, type Ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAlert } from '@/composables/alert'
import { useNoticeStore } from '@/stores/notice-store'
import { useSessionStore } from '@/stores/session'
import { requestAccountDeletion } from '@/api/session'

export type MemberDangerActions = {
  onDeleteAccount: () => Promise<void>
  deleting_account: Ref<boolean>
}

export const memberDangerActionsKey = Symbol(
  'memberDangerActions'
) as InjectionKey<MemberDangerActions>

/**
 * Destructive member actions. Currently a single action: delete account.
 * Wires the confirm-alert + toast feedback used by the danger-zone tab and
 * the mobile index.
 *
 * Created once at the settings root and provided via `memberDangerActionsKey`
 * so any tab can call the same handler without re-wiring emit chains.
 */
export function useMemberDangerActions(close: () => void): MemberDangerActions {
  const alert = useAlert()
  const notice = useNoticeStore()
  const router = useRouter()
  const session = useSessionStore()

  const deleting_account = ref(false)

  async function onDeleteAccount() {
    const confirmed = await alert.warn({
      title: 'alert.delete-account.title',
      message: 'alert.delete-account.message',
      confirmLabel: 'alert.delete-account.confirm',
      confirmAudio: 'card.delete'
    }).response

    if (!confirmed) return

    deleting_account.value = true

    try {
      await requestAccountDeletion()
    } catch {
      // The account is marked deleted before Stripe runs, so a failure here leaves it fully live.
      notice.error('toast.error.account-delete-failed')
      return
    } finally {
      deleting_account.value = false
    }

    // The server-side revoke doesn't clear this tab's still-usable local token.
    await session.discardRevokedSession()

    notice.success('toast.success.account-deleted', {
      variant: 'panel',
      closable: false,
      actions: [
        { label: 'alert.delete-account.notice-action', onClick: () => {}, closesOnClick: true }
      ],
      onDismiss: () => {
        close()
        router.push({ name: 'welcome' })
      }
    })
  }

  return {
    onDeleteAccount,
    deleting_account
  }
}
