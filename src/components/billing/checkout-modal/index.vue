<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import DialogCard from '@/components/layout-kit/dialog-card/index.vue'
import {
  DialogCardBody,
  DialogCardClose,
  DialogCardHeader,
  DialogCardPager,
  DialogCardToolbar
} from '@/components/layout-kit/dialog-card'
import UiButton from '@/components/ui-kit/button/index.vue'
import PaymentStatus from './payment-status.vue'
import SuccessView from './success-view.vue'
import CheckoutFooter from './checkout-footer.vue'
import { useCheckout, type CheckoutResponse } from './use-checkout'
import { useLayerContext } from '@/overlay'
import { policy } from '@/platform/policy'
import { openExternal } from '@/platform/links'

export type { CheckoutResponse }

const { t } = useI18n()
const { close, dismiss } = useLayerContext()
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
  <dialog-card v-if="is_website" data-testid="checkout-in-app" size="md">
    <dialog-card-header :title="t('billing.in-app.title')" />

    <dialog-card-body data-testid="checkout-in-app__scroll-area">
      <p data-testid="checkout-in-app__body" class="text-ink py-10 text-center">
        {{ t('billing.in-app.body') }}
      </p>
    </dialog-card-body>

    <dialog-card-toolbar>
      <ui-button
        data-testid="checkout-in-app__open-site"
        data-palette="brand"
        full-width
        size="lg"
        @press="onOpenSite"
      >
        {{ t('billing.in-app.open-site-button') }}
      </ui-button>
    </dialog-card-toolbar>
  </dialog-card>

  <dialog-card v-else data-testid="checkout" size="md">
    <dialog-card-header v-if="status !== 'success'" :title="t('billing.checkout.title')">
      <template #start>
        <dialog-card-close
          :label="t('billing.checkout.close-label')"
          :disabled="status === 'confirming'"
        />
      </template>
    </dialog-card-header>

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

    <dialog-card-toolbar v-if="status !== 'success'">
      <checkout-footer :status="status" :is_ready="is_ready" @submit="onSubmit" />
    </dialog-card-toolbar>
  </dialog-card>
</template>
