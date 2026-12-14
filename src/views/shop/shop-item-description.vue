<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { POWER_UP_FORTUNE } from '@shared/powerups'
import type { CardTrait } from '@shared/card-traits'
import { FortuneMark, TRAIT_ICONS } from '@/components/items'
import UiIconLabel from '@/components/ui-kit/icon-label.vue'
import type { ShopItem } from './catalog'

type ShopItemDescriptionProps = {
  item: ShopItem
}

const { item } = defineProps<ShopItemDescriptionProps>()

const { t, te } = useI18n()

const fortune = computed<number | undefined>(
  () => POWER_UP_FORTUNE[item.key as keyof typeof POWER_UP_FORTUNE]
)

const trait_mentions = computed(() => {
  const traits = Object.keys(TRAIT_ICONS) as CardTrait[]
  const mentions = traits.map((trait) => ({
    trait,
    label_key: `shop.item.${item.key}.trait.${trait}-label`
  }))

  return mentions.filter(({ label_key }) => te(label_key))
})
</script>

<template>
  <i18n-t :keypath="`shop.item.${item.key}.description`" tag="p" scope="global">
    <template #fortune>
      <fortune-mark data-palette="purple">{{
        t('shop.item.fortune-raise-label', { amount: fortune })
      }}</fortune-mark>
    </template>
    <template v-for="{ trait, label_key } in trait_mentions" :key="trait" #[trait]>
      <ui-icon-label as="strong" :icon-left="TRAIT_ICONS[trait]">{{ t(label_key) }}</ui-icon-label>
    </template>
    <template #fortune_name>
      <fortune-mark variant="ink" data-palette="purple">{{
        t('shop.item.fortune-name-label')
      }}</fortune-mark>
    </template>
  </i18n-t>
</template>
