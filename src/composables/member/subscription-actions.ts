import { dialogCardPlacement } from '@/components/layout-kit/dialog-card/placement'
import { useI18n } from 'vue-i18n'
import { useCancelSubscriptionMutation, useResumeSubscriptionMutation } from '@/api/billing'
import { useMemberDeckCountQuery } from '@/api/decks'
import { useAlert } from '@/composables/alert'
import { useNoticeStore } from '@/stores/notice-store'
import { useOverlay } from '@/overlay'
import Checkout from '@/components/billing/checkout-modal/index.vue'
import { FREE_DECK_LIMIT } from '@/config/plans'

/**
 * Subscription lifecycle orchestrators for the billing plan section: upgrade a
 * free member (opens checkout), cancel at period end (confirm-alert + mutation),
 * and resume a canceling plan. Owns the cancel/resume billing mutations and
 * surfaces their loading state, plus the notices. `onCancel` is a no-op when the
 * member dismisses the confirm-alert.
 */
export function useSubscriptionActions() {
  const { t } = useI18n()
  const alert = useAlert()
  const notice = useNoticeStore()
  const { open } = useOverlay()
  const cancelMutation = useCancelSubscriptionMutation()
  const resumeMutation = useResumeSubscriptionMutation()
  const { data: deckCount } = useMemberDeckCountQuery()

  async function onUpgrade() {
    const placement = dialogCardPlacement('md')

    const { result } = open(Checkout, { placement })
    await result
  }

  async function onCancel() {
    // Over the free deck limit, cancelling starts the 15-day downgrade grace.
    const over_limit = (deckCount.value ?? 0) > FREE_DECK_LIMIT
    const message = over_limit
      ? t('settings.subscription.plan.cancel-over-limit')
      : t('settings.subscription.plan.cancel-confirm')

    const { response } = alert.warn({
      title: t('settings.subscription.plan.cancel-confirm-title'),
      message,
      confirmLabel: t('settings.subscription.plan.cancel-confirm-button'),
      cancelLabel: t('settings.subscription.plan.cancel-abort')
    })

    if (!(await response)) return

    try {
      await cancelMutation.mutateAsync(true)
      notice.success(t('settings.subscription.plan.cancel-success'), { variant: 'panel' })
    } catch {
      notice.error(t('settings.subscription.plan.cancel-error'), { variant: 'panel' })
    }
  }

  async function onResume() {
    try {
      await resumeMutation.mutateAsync()
      notice.success(t('settings.subscription.plan.resume-success'), { variant: 'panel' })
    } catch {
      notice.error(t('settings.subscription.plan.resume-error'), { variant: 'panel' })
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
