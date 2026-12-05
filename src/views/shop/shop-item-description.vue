<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { POWER_UP_FORTUNE } from '@shared/powerups'
import { FortunePill } from '@/components/items'
import type { ShopItem } from './catalog'

type ShopItemDescriptionProps = {
  item: ShopItem
}

const { item } = defineProps<ShopItemDescriptionProps>()

const { t } = useI18n()

const fortune = computed<number | undefined>(
  () => POWER_UP_FORTUNE[item.key as keyof typeof POWER_UP_FORTUNE]
)
</script>

<template>
  <i18n-t :keypath="`shop.item.${item.key}.description`" tag="p" scope="global">
    <template #fortune>
      <fortune-pill data-palette="purple">{{
        t('shop.item.fortune-raise-label', { amount: fortune })
      }}</fortune-pill>
    </template>
  </i18n-t>
</template>
