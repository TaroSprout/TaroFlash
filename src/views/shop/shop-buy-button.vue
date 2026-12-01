<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import UiButton from '@/components/ui-kit/button/index.vue'
import UiPaperclips from '@/components/ui-kit/paperclips.vue'
import { useShopStore } from '@/stores/shop'
import type { ShopItem } from './catalog'

type ShopBuyButtonProps = {
  item: ShopItem
}

const { item } = defineProps<ShopBuyButtonProps>()

const { t } = useI18n()
const shop = useShopStore()
</script>

<template>
  <ui-button
    data-testid="shop-buy-button"
    data-palette="yellow"
    full-width
    size="lg"
    :disabled="!shop.canAfford(item)"
    @press="shop.buy(item)"
  >
    {{ t('shop.detail.buy-button') }}
    <template #badge>
      <ui-paperclips class="text-current!" :amount="item.cost" />
    </template>
  </ui-button>
</template>
