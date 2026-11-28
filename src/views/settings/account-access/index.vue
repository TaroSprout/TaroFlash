<script setup lang="ts">
import { ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import DialogCard from '@/components/layout-kit/dialog-card/index.vue'
import { DialogCardHeader } from '@/components/layout-kit/dialog-card'
import UiButton from '@/components/ui-kit/button/index.vue'
import AccountAccessContent, { type AccountAccessContentPage } from './account-access-content.vue'
import { useLayerContext } from '@/overlay'

const { t } = useI18n()
const { close, dismiss } = useLayerContext()

const page = ref<AccountAccessContentPage>('menu')
const content = useTemplateRef<{ title: string }>('content')
</script>

<template>
  <dialog-card data-testid="account-access-modal" size="sm">
    <dialog-card-header floating :title="content?.title">
      <template #start>
        <ui-button
          v-if="page === 'menu'"
          data-testid="dialog-card__close"
          icon-left="close"
          icon-only
          rounded-full
          @press="dismiss()"
        >
          {{ t('dialog-card.close-label') }}
        </ui-button>

        <ui-button
          v-else
          data-testid="account-access-modal__back"
          icon-left="arrow-back"
          icon-only
          rounded-full
          :sfx="{ press: 'ui.press' }"
          @press="page = 'menu'"
        >
          {{ t('account-access-modal.back-label') }}
        </ui-button>
      </template>
    </dialog-card-header>

    <account-access-content ref="content" v-model:page="page" :close="close" />
  </dialog-card>
</template>
