<script setup lang="ts">
import ShopItemRow from './shop-item-row.vue'
import ShopInlineDetail from './shop-inline-detail.vue'
import type { ShopItem, ShopItemId } from './catalog'

type ShopItemListProps = {
  items: readonly ShopItem[]
  selected_id: ShopItemId
  inline: boolean
}

const { items, selected_id, inline } = defineProps<ShopItemListProps>()

const emit = defineEmits<{ select: [item_id: ShopItemId] }>()

function isExpanded(item: ShopItem) {
  return inline && item.id === selected_id
}
</script>

<template>
  <ul data-testid="shop-item-list" class="flex min-w-0 flex-1 flex-col gap-2">
    <li
      v-for="item in items"
      :key="item.id"
      data-testid="shop-item-list__item"
      :data-expanded="isExpanded(item) || undefined"
      class="data-[expanded]:overflow-hidden data-[expanded]:rounded-2_5 data-[expanded]:bg-raised"
    >
      <shop-item-row
        :item
        :active="item.id === selected_id"
        :expanded="isExpanded(item)"
        @select="emit('select', item.id)"
      />
      <shop-inline-detail v-if="isExpanded(item)" :item />
    </li>
  </ul>
</template>
