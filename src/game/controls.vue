<script setup lang="ts">
import { computed } from 'vue'
import DealerBubble from './components/dealer-bubble/index.vue'
import InkedButton from './components/inked-button/index.vue'
import Pouch from './components/pouch/index.vue'
import { lineMaxWidth, linePlace, pouchPlace } from './fixture-places'
import type { TableSpace } from './stage'
import type { SceneAction, SceneLine } from './use-game'

type GameControlsProps = {
  space: TableSpace
  has_pouch: boolean
  action: SceneAction | null
  line: SceneLine | null
}

const { space, has_pouch, action, line } = defineProps<GameControlsProps>()

const pouch_style = computed(() => pouchPlace(space))
const line_max_width = computed(() => lineMaxWidth(space))
const line_style = computed(() => (line ? linePlace(line, space) : undefined))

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
      v-if="line"
      data-testid="game-controls__line"
      class="absolute left-0 w-max"
      :style="line_style"
    >
      <dealer-bubble :thoughts="line.thoughts" :max_width="line_max_width" />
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
