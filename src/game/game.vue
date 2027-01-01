<script setup lang="ts">
import { computed } from 'vue'
import GameCloth from './components/cloth/index.vue'
import GameControls from './controls.vue'
import { fixtureBoxes, isOnPouch, pouchObstacle } from './fixture-places'
import GameFixtures from './fixtures.vue'
import { floatRow } from './floating-row'
import { useKeyboard } from './input'
import type { Place } from './place'
import { usePouchSlide } from './pouch-slide'
import { GameStage, NO_OBSTACLE, useTableSpace, type Spot } from './stage'
import { useGame, type OpenScene } from './use-game'

type GameProps = {
  opens_at: Place
  openScene: OpenScene
}

const { opens_at, openScene } = defineProps<GameProps>()

const space = useTableSpace()
const pouch_slide = usePouchSlide()
const { place, arrangement, row, action, line, counts, action_set, markDrawn } = useGame(
  opens_at,
  openScene
)

useKeyboard(() => action_set.value)

const has_pouch = computed(() => place.value.at !== 'start')

const drawn_arrangement = computed(() => {
  if (!space.value) return arrangement.value

  const drawn = {
    has_pouch: has_pouch.value,
    counts: counts.value,
    slid_down: pouch_slide.value.down
  }
  const boxes = fixtureBoxes(space.value, drawn)

  return floatRow(arrangement.value, boxes)
})

const obstacle = computed(() =>
  space.value && has_pouch.value ? pouchObstacle(space.value, pouch_slide.value) : NO_OBSTACLE
)

function isCovered(spot: Spot): boolean {
  return space.value !== null && isOnPouch(spot, space.value, pouch_slide.value.down)
}
</script>

<template>
  <div v-if="space" data-testid="game" class="relative h-full overflow-hidden">
    <game-cloth :width="space.width" :height="space.height" />
    <game-stage
      :arrangement="drawn_arrangement"
      :row="row"
      :obstacle="obstacle"
      :is-covered="isCovered"
      @vue:mounted="markDrawn"
      @vue:updated="markDrawn"
    >
      <template #between>
        <game-fixtures :space="space" :has_pouch="has_pouch" :counts="counts" />
      </template>
    </game-stage>
    <game-controls :space="space" :action="action" :line="line" />
  </div>
</template>
