import { useOverlay } from '@/overlay/open'
import LoginSheet from './sheet.vue'

/** Opens the login dialog as a mobile sheet on small viewports. */
export function useLoginModal() {
  const { open } = useOverlay()

  function open_login() {
    return open<boolean>(LoginSheet, {
      placement: { base: 'center', sheet_below: '208' },
      open_sfx: 'dialog.open',
      close_sfx: 'dialog.close'
    })
  }

  return { open: open_login }
}
