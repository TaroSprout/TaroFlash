<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import DialogCard from '@/components/layout-kit/dialog-card/index.vue'
import {
  DialogCardBody,
  DialogCardClose,
  DialogCardHeader,
  DialogCardToolbar
} from '@/components/layout-kit/dialog-card'
import UiButton from '@/components/ui-kit/button/index.vue'
import { useChangeCard, type ChangeCardResponse } from './use-change-cc'
import { useLayerContext } from '@/overlay'
import { policy } from '@/platform/policy'
import { openExternal } from '@/platform/links'

export type { ChangeCardResponse }

type ChangeCardModalProps = {
  has_existing_card?: boolean
}

const { has_existing_card = false } = defineProps<ChangeCardModalProps>()

const { t } = useI18n()
const { close, dismiss } = useLayerContext()
const is_website = policy.payments === 'website'
const change_card = is_website ? null : useChangeCard(close)
const is_loading = computed(() => change_card?.is_loading.value ?? false)
const is_submitting = computed(() => change_card?.is_submitting.value ?? false)
const is_ready = computed(() => change_card?.is_ready.value ?? false)
const load_error = computed(() => change_card?.load_error.value ?? false)

const title = computed(() =>
  has_existing_card
    ? t('settings.subscription.change-card.change-title')
    : t('settings.subscription.change-card.add-title')
)
const submit_label = computed(() =>
  has_existing_card
    ? t('settings.subscription.change-card.change-submit')
    : t('settings.subscription.change-card.add-submit')
)

function onSubmit() {
  void change_card?.onSubmit()
}

function onOpenSite() {
  dismiss()
  openExternal('https://taro-flash.com')
}
</script>

<template>
  <dialog-card v-if="is_website" data-testid="change-card-modal" size="lg">
    <dialog-card-header :title="t('billing.change-card.in-app.title')" />

    <dialog-card-body data-testid="change-card-modal__scroll-area">
      <div data-testid="change-card-modal__body" class="flex flex-col gap-4 pt-4">
        <p data-testid="change-card-modal__in-app" class="text-ink py-10 text-center">
          {{ t('billing.change-card.in-app.body') }}
        </p>
      </div>
    </dialog-card-body>

    <dialog-card-toolbar>
      <ui-button
        data-testid="change-card-modal__open-site"
        data-palette="brand"
        full-width
        size="lg"
        @press="onOpenSite"
      >
        {{ t('billing.change-card.in-app.open-site-button') }}
      </ui-button>
    </dialog-card-toolbar>
  </dialog-card>

  <dialog-card v-else data-testid="change-card-modal" size="lg">
    <dialog-card-header :title="title">
      <template #start>
        <dialog-card-close :disabled="is_submitting" />
      </template>
    </dialog-card-header>

    <dialog-card-body data-testid="change-card-modal__scroll-area">
      <div data-testid="change-card-modal__body" class="flex flex-col gap-4 pt-4">
        <p
          v-if="is_loading"
          data-testid="change-card-modal__loading"
          class="text-ink py-10 text-center"
        >
          {{ t('settings.subscription.change-card.loading') }}
        </p>
        <p
          v-else-if="load_error"
          data-testid="change-card-modal__error"
          data-palette="danger"
          class="py-10 text-center text-(--color-accent-text)"
        >
          {{ t('settings.subscription.change-card.error') }}
        </p>
        <div ref="container" data-testid="change-card-modal__payment-element"></div>
      </div>
    </dialog-card-body>

    <dialog-card-toolbar v-if="!is_loading && !load_error">
      <ui-button
        data-testid="change-card-modal__submit"
        data-palette="brand"
        full-width
        size="lg"
        :loading="is_submitting"
        :disabled="!is_ready"
        @press="onSubmit"
      >
        {{ submit_label }}
      </ui-button>
    </dialog-card-toolbar>
  </dialog-card>
</template>
