<script setup lang="ts">
import { computed } from 'vue'
import { COUNT_KINDS } from './components/count/icons'
import GameCount from './components/count/index.vue'
import DealerBubble from './components/dealer-bubble/index.vue'
import InkedButton from './components/inked-button/index.vue'
import Pouch from './components/pouch/index.vue'
import { countPlace, lineMaxWidth, linePlace, pouchPlace } from './fixture-places'
import type { TableSpace } from './stage'
import type { SceneAction, SceneCounts, SceneLine } from './use-game'

type GameControlsProps = {
  space: TableSpace
  has_pouch: boolean
  action: SceneAction | null
  line: SceneLine | null
  counts: SceneCounts | null
}

const { space, has_pouch, action, line, counts } = defineProps<GameControlsProps>()

const pouch_style = computed(() => pouchPlace(space))

const placed_counts = computed(() => {
  if (!counts) return []

  return COUNT_KINDS.map((kind) => ({ kind, count: counts[kind], place: countPlace(kind, space) }))
})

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
      v-for="{ kind, count, place } in placed_counts"
      :key="kind"
      data-testid="game-controls__count"
      class="absolute -translate-y-1/2"
      :style="place"
    >
      <game-count :count="count" :kind="kind" />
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
