<script setup lang="ts">
import { computed } from 'vue'
import ScrollRegion from '@/components/layout-kit/scroll-region/index.vue'
import { useColumnWidth } from '@/layout-context'
import ShopDetail from './shop-detail.vue'
import ShopItemList from './shop-item-list.vue'
import { useShopSelection } from './composables/use-shop-selection'

const is_two_column = useColumnWidth('dialog').atLeast('--column-dialog-md')
const { items, selected_key, selected, select } = useShopSelection()

const is_inline = computed(() => !is_two_column.value)
</script>

<template>
  <div
    data-testid="shop-body"
    class="flex min-h-0 gap-10"
    :class="is_two_column ? 'h-132 max-h-full self-center px-8 pt-5' : 'h-full'"
  >
    <shop-detail v-if="is_two_column" :item="selected" class="pb-(--dialog-px)" />
    <scroll-region
      data-testid="shop-body__list"
      class="relative flex min-h-0 min-w-0 flex-1 flex-col"
      scroller_class="pb-(--dialog-px)"
    >
      <shop-item-list :items :selected_key :inline="is_inline" @select="select" />
    </scroll-region>
  </div>
</template>
