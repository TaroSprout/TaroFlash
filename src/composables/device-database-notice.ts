import type { Copy } from '@/i18n'
import { useNoticeStore } from '@/stores/notice-store'
import type { DeviceDatabaseStatus } from '@/sync'
import { useDeviceDatabase } from './device-database'

type NoticeStore = ReturnType<typeof useNoticeStore>

export function blockingPanel(subMessage: Copy) {
  return {
    subMessage,
    variant: 'panel' as const,
    closable: false,
    actions: [{ label: 'notice.refresh-label' as const, onClick: () => location.reload() }]
  }
}

export function raiseSyncUpdateNotice(notice: NoticeStore): void {
  const options = blockingPanel('change-sync.newer.message')

  notice.error('change-sync.newer.heading', options)
}

export function useDeviceDatabaseNotice(): void {
  const notice = useNoticeStore()
  const { settled } = useDeviceDatabase()

  function raise(current: DeviceDatabaseStatus) {
    if (current === 'busy') {
      const options = blockingPanel('device-database.busy.message')
      notice.warn('device-database.busy.heading', options)
    }

    if (current === 'newer' || current === 'failed') {
      const options = blockingPanel('device-database.newer.message')
      notice.error('device-database.newer.heading', options)
    }
  }

  void settled.then(raise)
}
