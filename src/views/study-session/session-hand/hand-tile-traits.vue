<script setup lang="ts">
import type { CardTrait } from '@shared/card-traits'
import { TRAIT_ICONS } from '@/components/items'
import UiIcon from '@/components/ui-kit/icon.vue'

type HandTileTraitsProps = {
  traits: readonly CardTrait[]
  cover?: DeckCover
}

const { traits, cover } = defineProps<HandTileTraitsProps>()
</script>

<template>
  <div
    v-if="traits.length > 0"
    data-testid="hand-tile__traits"
    :data-palette="cover?.palette"
    class="absolute top-3.5 right-3 flex w-5 mt-(--hand-tile-traits-nudge,0px) mr-(--hand-tile-traits-nudge,0px) [zoom:var(--hand-tile-traits-zoom,1)] flex-col items-center gap-0.5 text-(--color-on-accent) overlay-downgrade:top-[7px] overlay-downgrade:right-[5.67px]"
  >
    <ui-icon
      v-for="trait in traits"
      :key="trait"
      data-testid="hand-tile__trait"
      :src="TRAIT_ICONS[trait]"
      class="size-5"
    />
  </div>
</template>
