import { ref } from 'vue'
import { useDockPopover } from './popovers'

export type PanelPopover = 'page-settings' | 'import-sources' | 'reader-settings'

export function usePortaledPanel(name: PanelPopover) {
  const root = ref<HTMLElement | null>(null)
  const popover = useDockPopover(name, root)

  return {
    root,
    is_open: popover.is_open,
    open: popover.open,
    close: popover.close
  }
}
