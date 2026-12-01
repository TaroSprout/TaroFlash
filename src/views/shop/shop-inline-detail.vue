<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import ShopBuyButton from './shop-buy-button.vue'
import type { ShopItem } from './catalog'

type ShopInlineDetailProps = {
  item: ShopItem
}

const { item } = defineProps<ShopInlineDetailProps>()

const { t } = useI18n()
</script>

<template>
  <div data-testid="shop-inline-detail" class="flex flex-col gap-8 p-4 text-ink">
    <p data-testid="shop-inline-detail__description" class="text-lg">
      {{ t(`shop.item.${item.key}.description`) }}
    </p>

    <shop-buy-button :cost="item.cost" />
  </div>
</template>
