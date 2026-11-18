<script setup lang="ts">
import { onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useQueryCache } from '@pinia/colada'
import { currentLocale } from '@/i18n'
import { restoreAccount } from '@/api/session'
import { useMemberStore } from '@/stores/member'
import { useSessionStore } from '@/stores/session'
import { useNoticeStore, type Notice } from '@/stores/notice-store'
import logger from '@/utils/logger'

const { t } = useI18n()
const router = useRouter()
const member = useMemberStore()
const session = useSessionStore()
const notice = useNoticeStore()
const query_cache = useQueryCache()

let panel: Notice | null = null

onMounted(open)
onUnmounted(dismiss)

function deleteDate(): string {
  if (!member.delete_at) return ''

  const locale = currentLocale()

  return new Date(member.delete_at).toLocaleDateString(locale, {
    month: 'long',
    day: 'numeric',
    year: 'numeric'
  })
}

function open(): void {
  const heading = t('pending-deletion-notice.heading')
  const date = deleteDate()
  const sub_message = t('pending-deletion-notice.message', { date })
  const recover_label = t('pending-deletion-notice.recover-button')
  const sign_out_label = t('pending-deletion-notice.sign-out-button')

  panel = notice.warn(heading, {
    subMessage: sub_message,
    variant: 'panel',
    persist: true,
    closable: false,
    actions: [
      { label: recover_label, onClick: onRecover },
      { label: sign_out_label, onClick: () => session.logout(), closesOnClick: true }
    ],
    onDismiss
  })
}

function dismiss(): void {
  if (!panel) return

  notice.removeNotice(panel)
  panel = null
}

function onDismiss(): void {
  panel = null
  if (member.pending_deletion) session.logout()
}

async function onRecover(): Promise<void> {
  try {
    await restoreAccount()
  } catch (e) {
    logger.error(`Restore failed: ${(e as Error).message}`)

    const message = t('toast.error.account-restore-failed')

    notice.error(message)
    return
  }

  await query_cache.invalidateQueries()

  dismiss()

  const message = t('toast.success.account-restored')

  notice.success(message)
  router.push({ name: 'dashboard' })
}
</script>
