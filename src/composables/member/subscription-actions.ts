import { useCancelSubscriptionMutation, useResumeSubscriptionMutation } from '@/api/billing'
import { useAlert } from '@/composables/alert'
import { useNoticeStore } from '@/stores/notice-store'
import { dialogCardPlacement, useOverlay } from '@/overlay'
import { CheckoutModal as Checkout } from '@/components/billing'

/**
 * Subscription lifecycle orchestrators for the billing plan section: upgrade a
 * free member (opens checkout), cancel at period end (confirm-alert + mutation),
 * and resume a canceling plan. Owns the cancel/resume billing mutations and
 * surfaces their loading state, plus the notices. `onCancel` is a no-op when the
 * member dismisses the confirm-alert.
 */
export function useSubscriptionActions() {
  const alert = useAlert()
  const notice = useNoticeStore()
  const { open } = useOverlay()
  const cancelMutation = useCancelSubscriptionMutation()
  const resumeMutation = useResumeSubscriptionMutation()

  async function onUpgrade() {
    const placement = dialogCardPlacement('md')

    const { result } = open(Checkout, { placement })
    await result
  }

  async function onCancel() {
    const { response } = alert.warn({
      title: 'settings.subscription.plan.cancel-confirm-title',
      message: 'settings.subscription.plan.cancel-confirm',
      confirmLabel: 'settings.subscription.plan.cancel-confirm-button',
      cancelLabel: 'settings.subscription.plan.cancel-abort'
    })

    if (!(await response)) return

    try {
      await cancelMutation.mutateAsync(true)
      notice.success('settings.subscription.plan.cancel-success', { variant: 'panel' })
    } catch {
      notice.error('settings.subscription.plan.cancel-error', { variant: 'panel' })
    }
  }

  async function onResume() {
    try {
      await resumeMutation.mutateAsync()
      notice.success('settings.subscription.plan.resume-success', { variant: 'panel' })
    } catch {
      notice.error('settings.subscription.plan.resume-error', { variant: 'panel' })
    }
  }

  return {
    onUpgrade,
    onCancel,
    onResume,
    canceling: cancelMutation.isLoading,
    resuming: resumeMutation.isLoading
  }
}
