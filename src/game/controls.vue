<script setup lang="ts">
import { computed } from 'vue'
import Pouch from './components/pouch/index.vue'
import type { TableSpace } from './stage'

type GameControlsProps = {
  space: TableSpace
  has_pouch: boolean
}

const { space, has_pouch } = defineProps<GameControlsProps>()

const POUCH_RIGHT = -65
const POUCH_TOP = -28
const POUCH_TOP_BESIDE_SIDEBAR = 58

const pouch_style = computed(() => {
  const top = space.sidebar > 0 ? POUCH_TOP_BESIDE_SIDEBAR : POUCH_TOP

  return { right: `${POUCH_RIGHT}px`, top: `${top}px` }
})
</script>

<template>
  <div data-testid="game-controls" class="pointer-events-none absolute inset-0">
    <div v-if="has_pouch" data-testid="game-controls__pouch" class="absolute" :style="pouch_style">
      <pouch />
    </div>
  </div>
</template>
