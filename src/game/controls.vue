<script setup lang="ts">
import { computed } from 'vue'
import InkedButton from './components/inked-button/index.vue'
import Pouch from './components/pouch/index.vue'
import type { TableSpace } from './stage'
import type { SceneAction } from './use-game'

type GameControlsProps = {
  space: TableSpace
  has_pouch: boolean
  action: SceneAction | null
}

const { space, has_pouch, action } = defineProps<GameControlsProps>()

const POUCH_RIGHT = -65
const POUCH_TOP = -28
const POUCH_TOP_BESIDE_SIDEBAR = 58

const pouch_style = computed(() => {
  const top = space.sidebar > 0 ? POUCH_TOP_BESIDE_SIDEBAR : POUCH_TOP

  return { right: `${POUCH_RIGHT}px`, top: `${top}px` }
})

const action_style = computed(() => {
  if (!action) return undefined

  return { left: `${action.spot.x}px`, top: `${action.spot.y}px` }
})
</script>

<template>
  <div data-testid="game-controls" class="pointer-events-none absolute inset-0">
    <div v-if="has_pouch" data-testid="game-controls__pouch" class="absolute" :style="pouch_style">
      <pouch />
    </div>
    <div
      v-if="action"
      :key="action.label"
      data-testid="game-controls__action"
      class="pointer-events-auto absolute w-max -translate-1/2"
      :style="action_style"
    >
      <inked-button :label="action.label" @press="action.onPress" />
    </div>
  </div>
</template>
