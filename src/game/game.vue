<script setup lang="ts">
import GameCloth from './components/cloth/index.vue'
import GameControls from './controls.vue'
import type { Place } from './place'
import { GameStage, useTableSpace } from './stage'
import { useGame, type OpenScene } from './use-game'

type GameProps = {
  opens_at: Place
  openScene: OpenScene
}

const { opens_at, openScene } = defineProps<GameProps>()

const space = useTableSpace()
const { place, arrangement, action, line, markDrawn } = useGame(opens_at, openScene)
</script>

<template>
  <div v-if="space" data-testid="game" class="relative h-full overflow-hidden">
    <game-cloth :width="space.width" :height="space.height" />
    <game-stage :arrangement="arrangement" @vue:mounted="markDrawn" @vue:updated="markDrawn" />
    <game-controls
      :space="space"
      :has_pouch="place.at === 'session'"
      :action="action"
      :line="line"
    />
  </div>
</template>
