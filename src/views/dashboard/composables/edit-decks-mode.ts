import { useI18n } from 'vue-i18n'
import type { DockMode } from '@/composables/dock-mode'
import type { DockSlot } from '@/components/dock/resolve'

export function editDecksMode(): DockMode {
  const { t } = useI18n()

  return {
    sfx: 'dialog.open',
    esc_leaves: true,
    keys: ({ leave }) => {
      const phone: DockSlot = { kind: 'taro-phone' }
      const done: DockSlot = {
        kind: 'key',
        main: true,
        key: {
          icon: 'stop',
          label: t('dashboard.dock.done-label'),
          palette: 'yellow',
          icon_only: true,
          onPress: leave
        }
      }

      return { bottom_dock: [phone, done], side_dock: { top: [phone], foot: [done] } }
    }
  }
}
