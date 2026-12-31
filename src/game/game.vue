<script setup lang="ts">
import GameCloth from './components/cloth/index.vue'
import GameControls from './controls.vue'
import { isOnPouch } from './fixture-places'
import GameFixtures from './fixtures.vue'
import { useKeyboard } from './input'
import type { Place } from './place'
import { GameStage, useTableSpace, type Spot } from './stage'
import { useGame, type OpenScene } from './use-game'

type GameProps = {
  opens_at: Place
  openScene: OpenScene
}

const { opens_at, openScene } = defineProps<GameProps>()

const space = useTableSpace()
const { place, arrangement, row, action, line, counts, action_set, markDrawn } = useGame(
  opens_at,
  openScene
)

useKeyboard(() => action_set.value)

function isCovered(spot: Spot): boolean {
  return space.value !== null && isOnPouch(spot, space.value)
}
</script>

<template>
  <div v-if="space" data-testid="game" class="relative h-full overflow-hidden">
    <game-cloth :width="space.width" :height="space.height" />
    <game-stage
      :arrangement="arrangement"
      :row="row"
      :is-covered="isCovered"
      @vue:mounted="markDrawn"
      @vue:updated="markDrawn"
    >
      <template #between>
        <game-fixtures :space="space" :has_pouch="place.at !== 'start'" :counts="counts" />
      </template>
    </game-stage>
    <game-controls :space="space" :action="action" :line="line" />
  </div>
</template>
