<script setup lang="ts">
import { computed } from 'vue'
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
    class="flex items-start gap-10"
    :class="{ 'my-auto basis-132 px-8 pt-5': is_two_column }"
  >
    <shop-detail v-if="is_two_column" :item="selected" />
    <shop-item-list :items :selected_key :inline="is_inline" @select="select" />
  </div>
</template>
