<script setup lang="ts">
import { onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { useQueryCache } from '@pinia/colada'
import { currentLocale } from '@/i18n'
import { restoreAccount } from '@/api/session'
import { useMemberStore } from '@/stores/member'
import { useSessionStore } from '@/stores/session'
import { useNoticeStore, type Notice } from '@/stores/notice-store'
import logger from '@/utils/logger'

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
  const date = deleteDate()

  panel = notice.warn('pending-deletion-notice.heading', {
    subMessage: { key: 'pending-deletion-notice.message', params: { date } },
    variant: 'panel',
    persist: true,
    closable: false,
    actions: [
      { label: 'pending-deletion-notice.recover-button', onClick: onRecover },
      { label: 'pending-deletion-notice.sign-out-button', onClick: () => {}, closesOnClick: true }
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
  session.logout()
}

async function onRecover(): Promise<void> {
  try {
    await restoreAccount()
  } catch (e) {
    logger.error(`Restore failed: ${(e as Error).message}`)

    notice.error('toast.error.account-restore-failed')
    return
  }

  await query_cache.invalidateQueries()

  dismiss()

  notice.success('toast.success.account-restored')
  router.push({ name: 'dashboard' })
}
</script>
