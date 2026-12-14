<script setup lang="ts">
import type { CardTrait } from '@shared/card-traits'
import Card from '@/components/card/index.vue'
import HandTileTraits from './hand-tile-traits.vue'

type HandTileProps = {
  cover?: DeckCover
  tilt: number
  order: number
  traits: readonly CardTrait[]
}

const { cover, tilt, order, traits } = defineProps<HandTileProps>()
</script>

<template>
  <div
    data-testid="hand-tile"
    aria-hidden="true"
    :data-deal-order="order"
    class="relative w-full rotate-(--hand-tile-tilt)"
    :style="{ '--hand-tile-tilt': `${tilt}deg` }"
  >
    <card side="cover" :cover_config="cover" />
    <hand-tile-traits :traits="traits" :cover="cover" />
  </div>
</template>
