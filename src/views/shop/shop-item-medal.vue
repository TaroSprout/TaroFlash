<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import UiClippedChip from '@/components/ui-kit/clipped-chip.vue'
import UiIcon from '@/components/ui-kit/icon.vue'
import { useOwnedCount } from './composables/use-owned-count'
import type { ShopItem } from './catalog'

type ShopItemMedalProps = {
  item: ShopItem
  active: boolean
}

const { item, active } = defineProps<ShopItemMedalProps>()

const { t } = useI18n()
const owned = useTemplateRef<InstanceType<typeof UiClippedChip>>('owned')
const owned_count = useOwnedCount({
  item_key: () => item.key,
  target: () => (owned.value?.$el as HTMLElement | undefined) ?? null
})
</script>

<template>
  <span
    data-testid="shop-item-medal"
    :data-palette="item.palette"
    class="relative flex size-8.5 shrink-0 items-center justify-center rounded-2_5 bg-(--reward-foil-panel) text-(--reward-foil-flame-on-dark)"
  >
    <ui-icon :src="item.icon" class="size-5" />
    <ui-clipped-chip
      ref="owned"
      data-testid="shop-item-medal__owned"
      data-palette="yellow"
      :data-active="active"
      class="absolute -top-1.5 -right-2 flex h-4.5 min-w-4.5 items-center justify-center px-1.5 text-sm leading-none group-data-[tap-active=true]/tappable:[--chip-bg:var(--color-raised)] group-data-[tap-active=true]/tappable:[--chip-fg:var(--color-ink)] data-[active=true]:[--chip-bg:var(--color-raised)] data-[active=true]:[--chip-fg:var(--color-ink)]"
    >
      {{ t('shop.item-row.owned-label', { count: owned_count }) }}
    </ui-clipped-chip>
  </span>
</template>
