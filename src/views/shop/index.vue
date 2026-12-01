<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { DialogCard, DialogCardBody, DialogCardHeader } from '@/components/layout-kit/dialog-card'
import ShopBalance from './shop-balance.vue'
import ShopBody from './shop-body.vue'

const { t } = useI18n()
</script>

<template>
  <dialog-card
    data-testid="shop"
    size="xl"
    data-palette="green"
    class="bgx-circle-lattice bgx-size-[45px] bgx-opacity-6 dark:bgx-opacity-4 motion-rich:bgx-slide-diagonal"
  >
    <dialog-card-header :title="t('shop.header.title')">
      <template #end>
        <shop-balance />
      </template>
    </dialog-card-header>

    <dialog-card-body>
      <shop-body />
    </dialog-card-body>
  </dialog-card>
</template>
