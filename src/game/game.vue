<script setup lang="ts">
import type { Place } from './place'
import { GameStage, useTableSpace } from './stage'
import { useGame, type OpenScene } from './use-game'

type GameProps = {
  opens_at: Place
  openScene: OpenScene
}

const { opens_at, openScene } = defineProps<GameProps>()

const space = useTableSpace()
const { arrangement, markDrawn } = useGame(opens_at, openScene)
</script>

<template>
  <game-stage
    v-if="space"
    :arrangement="arrangement"
    @vue:mounted="markDrawn"
    @vue:updated="markDrawn"
  />
</template>
