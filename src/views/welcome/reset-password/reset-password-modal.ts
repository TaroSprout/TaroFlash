import { dialogCardPlacement } from '@/components/layout-kit/dialog-card/placement'
import { useOverlay } from '@/overlay/open'
import ResetPasswordModal from './index.vue'

/** Opens the post-recovery reset-password modal. */
export function useResetPasswordModal() {
  const { open } = useOverlay()

  function open_reset_password() {
    return open<boolean>(ResetPasswordModal, { placement: dialogCardPlacement('sm') })
  }

  return { open: open_reset_password }
}
