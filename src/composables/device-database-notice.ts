import type { Copy } from '@/i18n'
import { useNoticeStore } from '@/stores/notice-store'
import type { DeviceDatabaseStatus } from '@/sync'
import { useDeviceDatabase } from './device-database'

function blockingPanel(subMessage: Copy) {
  return {
    subMessage,
    variant: 'panel' as const,
    closable: false,
    actions: [{ label: 'notice.refresh-label' as const, onClick: () => location.reload() }]
  }
}

export function useDeviceDatabaseNotice(): void {
  const notice = useNoticeStore()
  const { settled } = useDeviceDatabase()

  function raise(current: DeviceDatabaseStatus) {
    if (current === 'busy') {
      const options = blockingPanel('device-database.busy.message')
      notice.warn('device-database.busy.heading', options)
    }

    if (current === 'newer') {
      const options = blockingPanel('device-database.newer.message')
      notice.error('device-database.newer.heading', options)
    }
  }

  void settled.then(raise)
}
