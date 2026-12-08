<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import HandTile from './hand-tile.vue'
import { handTilesOf } from './hand-tiles'
import { useStudySessionContext } from '../composables/study-session-context'
import { useHandSight } from '../composables/hand-sight'

const { view } = useStudySessionContext()
const { cards, decks } = view
const scroller = useTemplateRef<HTMLElement>('scroller')
useHandSight(scroller)

const tiles = computed(() => handTilesOf(cards.value, decks.value))
</script>

<template>
  <div
    ref="scroller"
    data-testid="session-hand"
    class="edge-fade-y size-full overflow-y-auto overscroll-y-contain [--edge-fade-bottom:--spacing(43)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
  >
    <div
      data-testid="session-hand__grid"
      class="grid grid-cols-3 gap-3.5 px-[calc(var(--dialog-px)+--spacing(3.5))] pt-1 pb-(--edge-fade-bottom)"
    >
      <hand-tile v-for="tile in tiles" :key="tile.card_id" data-deal-tile :cover="tile.cover" />
    </div>
  </div>
</template>
