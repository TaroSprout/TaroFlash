<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import UiButton from '@/components/ui-kit/button/index.vue'
import UiPaperclips from '@/components/ui-kit/paperclips.vue'

type ShopBuyButtonProps = {
  cost: number
}

const { cost } = defineProps<ShopBuyButtonProps>()

const { t } = useI18n()
</script>

<template>
  <ui-button data-testid="shop-buy-button" data-palette="yellow" full-width size="lg" disabled>
    {{ t('shop.detail.buy-button') }}
    <template #badge>
      <ui-paperclips class="text-current!" :amount="cost" />
    </template>
  </ui-button>
</template>
