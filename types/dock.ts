import type { Ref } from 'vue'

export type DockPopover = {
  is_open: Readonly<Ref<boolean>>
  open: () => void
  close: () => void
}
