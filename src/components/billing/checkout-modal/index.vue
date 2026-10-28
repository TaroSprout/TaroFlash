<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import DialogCard from '@/components/layout-kit/dialog-card/index.vue'
import DialogCardPager from '@/components/layout-kit/dialog-card/dialog-card-pager.vue'
import DialogCardBody from '@/components/layout-kit/dialog-card/dialog-card-body.vue'
import UiButton from '@/components/ui-kit/button.vue'
import PaymentStatus from './payment-status.vue'
import SuccessView from './success-view.vue'
import CheckoutFooter from './checkout-footer.vue'
import { useCheckout, type CheckoutResponse } from './use-checkout'
import { useOverlayContext } from '@/composables/overlay/overlay-context'
import { policy } from '@/platform/policy'
import { openExternal } from '@/platform/links'

export type { CheckoutResponse }

const { t } = useI18n()
const { close, dismiss } = useOverlayContext()
const is_website = policy.payments === 'website'
const checkout = is_website ? null : useCheckout(close)
const status = computed(() => checkout?.status.value ?? 'form')
const is_ready = computed(() => checkout?.is_ready.value ?? false)

function onSubmit() {
  void checkout?.onSubmit()
}

function onOpenSite() {
  dismiss()
  openExternal('https://taro-flash.com')
}
</script>

<template>
  <dialog-card
    v-if="is_website"
    data-testid="checkout-in-app"
    size="md"
    :title="t('billing.in-app.title')"
  >
    <dialog-card-body data-testid="checkout-in-app__scroll-area">
      <p data-testid="checkout-in-app__body" class="text-ink py-10 text-center">
        {{ t('billing.in-app.body') }}
      </p>
    </dialog-card-body>

    <template #toolbar>
      <ui-button
        data-testid="checkout-in-app__open-site"
        data-palette="brand"
        full-width
        size="lg"
        @press="onOpenSite"
      >
        {{ t('billing.in-app.open-site-button') }}
      </ui-button>
    </template>
  </dialog-card>

  <dialog-card
    v-else
    data-testid="checkout"
    size="md"
    :title="t('billing.checkout.title')"
    :show_header="status !== 'success'"
    :close_label="t('billing.checkout.close-label')"
    :close_disabled="status === 'confirming'"
  >
    <dialog-card-body data-testid="checkout__scroll-area">
      <div
        data-testid="checkout__pane"
        class="flex flex-1 flex-col gap-4 pt-4"
        :class="status === 'success' ? 'justify-center' : ''"
      >
        <dialog-card-pager mode="out-in">
          <div
            v-if="status !== 'success'"
            key="form"
            data-testid="checkout__body"
            class="flex flex-col gap-4"
          >
            <payment-status :status="status" />
            <div ref="container" data-testid="checkout__payment-element"></div>
          </div>

          <success-view v-else key="success" />
        </dialog-card-pager>
      </div>
    </dialog-card-body>

    <template v-if="status !== 'success'" #toolbar>
      <checkout-footer :status="status" :is_ready="is_ready" @submit="onSubmit" />
    </template>
  </dialog-card>
</template>
