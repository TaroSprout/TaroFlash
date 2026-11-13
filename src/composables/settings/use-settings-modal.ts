import { useOverlay } from '@/overlay/open'
import SettingsComponent from '@/views/settings/index.vue'

/** Opens the settings modal. Shared by the phone launcher and any other settings entry point. */
export function useSettingsModal() {
  const { open } = useOverlay()

  function open_settings() {
    return open(SettingsComponent, { placement: { base: 'center', sheet_below: '224x208' } })
  }

  return { open: open_settings }
}
