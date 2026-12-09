<script setup lang="ts">
import Card from '@/components/card/index.vue'
import HandTileStats from './hand-tile-stats.vue'
import type { TileStats } from './hand-tiles'

type HandTileProps = {
  cover?: DeckCover
  tilt: number
  order: number
  stats: TileStats
}

const { cover, tilt, order, stats } = defineProps<HandTileProps>()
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
    <hand-tile-stats :stats="stats" :cover="cover" />
  </div>
</template>
