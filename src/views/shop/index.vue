<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { DialogCard, DialogCardBody, DialogCardHeader } from '@/components/layout-kit/dialog-card'
import { useLayerContext } from '@/overlay'
import ShopBalance from './shop-balance.vue'
import ShopDetail from './shop-detail.vue'
import ShopItemList from './shop-item-list.vue'
import { useShopSelection } from './composables/use-shop-selection'

const { t } = useI18n()
const { placement } = useLayerContext()
const { items, selected_key, selected, select } = useShopSelection()

const is_sheet = computed(() => placement.value === 'sheet')
</script>

<template>
  <dialog-card
    data-testid="shop"
    size="xl"
    data-palette="green"
    class="bgx-circle-lattice bgx-size-[45px] bgx-opacity-6 dark:bgx-opacity-4"
  >
    <dialog-card-header :title="t('shop.header.title')">
      <template #end>
        <shop-balance />
      </template>
    </dialog-card-header>

    <dialog-card-body>
      <div
        data-testid="shop__body"
        class="flex items-start gap-10"
        :class="{ 'grow px-8 pt-5': !is_sheet }"
      >
        <shop-detail v-if="!is_sheet" :item="selected" />
        <shop-item-list :items :selected_key :inline="is_sheet" @select="select" />
      </div>
    </dialog-card-body>
  </dialog-card>
</template>
