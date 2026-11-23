import { dialogCardPlacement, useOverlay } from '@/overlay'
import ForgotPasswordModal from './index.vue'

/** Opens the forgot-password request modal. */
export function useForgotPasswordModal() {
  const { open } = useOverlay()

  function open_forgot_password() {
    const placement = dialogCardPlacement('sm')

    return open<boolean>(ForgotPasswordModal, { placement })
  }

  return { open: open_forgot_password }
}
