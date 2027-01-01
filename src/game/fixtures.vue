<script setup lang="ts">
import { computed } from 'vue'
import { COUNT_KINDS } from './components/count/icons'
import GameCount from './components/count/index.vue'
import Pouch from './components/pouch/index.vue'
import { countPlace, pouchPlace } from './fixture-places'
import type { TableSpace } from './stage'
import type { SceneCounts } from './use-game'

type GameFixturesProps = {
  space: TableSpace
  has_pouch: boolean
  counts: SceneCounts | null
}

const { space, has_pouch, counts } = defineProps<GameFixturesProps>()

const pouch_style = computed(() => pouchPlace(space))

const placed_counts = computed(() => {
  if (!counts) return []

  return COUNT_KINDS.map((kind) => ({ kind, count: counts[kind], place: countPlace(kind, space) }))
})
</script>

<template>
  <div
    data-testid="game-fixtures"
    class="pointer-events-none absolute inset-0 translate-y-(--obstacle-slide,0px)"
  >
    <div v-if="has_pouch" data-testid="game-fixtures__pouch" class="absolute" :style="pouch_style">
      <pouch />
    </div>
    <div
      v-for="{ kind, count, place } in placed_counts"
      :key="kind"
      data-testid="game-fixtures__count"
      class="absolute -translate-y-1/2"
      :style="place"
    >
      <game-count :count="count" :kind="kind" />
    </div>
  </div>
</template>
