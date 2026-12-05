<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { POWER_UP_FORTUNE } from '@shared/powerups'
import { FortuneMark } from '@/components/items'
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
      <fortune-mark data-palette="purple">{{
        t('shop.item.fortune-raise-label', { amount: fortune })
      }}</fortune-mark>
    </template>
    <template #fortune_name>
      <fortune-mark variant="ink" data-palette="purple">{{
        t('shop.item.fortune-name-label')
      }}</fortune-mark>
    </template>
  </i18n-t>
</template>
