<script setup lang="ts">
import ShopItemRow from './shop-item-row.vue'
import ShopInlineDetail from './shop-inline-detail.vue'
import ShopLockedRows from './shop-locked-rows.vue'
import type { ShopItemKey } from '@shared/shop'
import type { ShopItem } from './catalog'

type ShopItemListProps = {
  items: readonly ShopItem[]
  selected_key: ShopItemKey
  inline: boolean
}

const { items, selected_key, inline } = defineProps<ShopItemListProps>()

const emit = defineEmits<{ select: [item_key: ShopItemKey] }>()

function isExpanded(item: ShopItem) {
  return inline && item.key === selected_key
}
</script>

<template>
  <ul data-testid="shop-item-list" class="flex min-w-0 flex-1 flex-col gap-2">
    <li
      v-for="item in items"
      :key="item.key"
      data-testid="shop-item-list__item"
      :data-expanded="isExpanded(item) || undefined"
      class="data-[expanded]:overflow-hidden data-[expanded]:rounded-2_5 data-[expanded]:bg-raised"
    >
      <shop-item-row
        :item
        :active="item.key === selected_key"
        :expanded="isExpanded(item)"
        @select="emit('select', item.key)"
      />
      <shop-inline-detail v-if="isExpanded(item)" :item />
    </li>
    <li data-testid="shop-item-list__locked" aria-hidden="true">
      <shop-locked-rows />
    </li>
  </ul>
</template>
