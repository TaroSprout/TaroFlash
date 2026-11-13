import { dialogCardPlacement } from '@/components/layout-kit/dialog-card/placement'
import { useOverlay } from '@/overlay/open'
import ForgotPasswordModal from './index.vue'

/** Opens the forgot-password request modal. */
export function useForgotPasswordModal() {
  const { open } = useOverlay()

  function open_forgot_password() {
    return open<boolean>(ForgotPasswordModal, { placement: dialogCardPlacement('sm') })
  }

  return { open: open_forgot_password }
}
