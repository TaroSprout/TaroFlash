<script setup lang="ts">
import ShopBuyButton from './shop-buy-button.vue'
import ShopItemDescription from './shop-item-description.vue'
import type { ShopItem } from './catalog'

type ShopInlineDetailProps = {
  item: ShopItem
}

const { item } = defineProps<ShopInlineDetailProps>()
</script>

<template>
  <div data-testid="shop-inline-detail" class="flex flex-col gap-8 p-4 text-ink">
    <shop-item-description data-testid="shop-inline-detail__description" :item class="text-lg" />

    <shop-buy-button :item />
  </div>
</template>
