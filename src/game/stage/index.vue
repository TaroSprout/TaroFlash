<script setup lang="ts">
import { computed, onMounted, onUpdated } from 'vue'
import { backToFront, type Arrangement } from './arrangement'
import { useDirector } from './director'

type GameStageProps = {
  arrangement: Arrangement
}

const { arrangement } = defineProps<GameStageProps>()

const director = useDirector()

const objects = computed(() => backToFront(arrangement))

onMounted(() => director.direct(arrangement))
onUpdated(() => director.direct(arrangement))
</script>

<template>
  <div data-testid="game-stage" class="relative h-full overflow-hidden">
    <div
      v-for="object in objects"
      :key="object.id"
      :ref="(el) => director.keepEl(object.id, el)"
      data-testid="game-stage__object"
      class="absolute top-0 left-0"
    >
      <component :is="object.component" v-bind="object.props" />
    </div>
  </div>
</template>
