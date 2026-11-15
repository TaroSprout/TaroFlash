import { dialogCardPlacement } from '@/components/layout-kit/dialog-card/placement'
import { useI18n } from 'vue-i18n'
import Checkout from '@/components/billing/checkout-modal/index.vue'
import { useAlert } from '@/composables/alert'
import { useOverlay } from '@/overlay'
import { useCan } from '@/composables/can'

/**
 * Gate for the paid-only card-image feature. Mirrors
 * `useDeckActions.guardCreateDeck`: the FE check is UX only — the real boundary
 * is the `media` INSERT RLS policy. Free members get an upgrade alert that opens
 * the subscription Checkout modal on confirm.
 */
export function useCardImageGate() {
  const { t } = useI18n()
  const alert = useAlert()
  const { open } = useOverlay()
  const can = useCan()

  /**
   * Resolve `true` when the current member may upload card images. For a free
   * member, shows the upgrade alert (opening Checkout on confirm) and resolves
   * `false` — the caller should abort the upload.
   */
  async function guardCardImage(): Promise<boolean> {
    if (can.useCardImages.value) return true

    const confirmed = await alert.warn({
      title: t('errors.card-images-paid.title'),
      message: t('errors.card-images-paid.message'),
      confirmLabel: t('errors.card-images-paid.upgrade-cta')
    }).response

    if (!confirmed) return false

    const placement = dialogCardPlacement('md')

    open(Checkout, { placement })
    return false
  }

  return { guardCardImage }
}
