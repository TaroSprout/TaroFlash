<script setup lang="ts">
import { computed, onMounted, onUpdated, useTemplateRef } from 'vue'
import { backToFront, type Arrangement } from './arrangement'
import { useDirector } from './director'
import { useStageInput } from './input'

type GameStageProps = {
  arrangement: Arrangement
}

const { arrangement } = defineProps<GameStageProps>()

const director = useDirector()
const stage = useTemplateRef<HTMLElement>('stage')
const input = useStageInput(stage, director, () => arrangement)

const objects = computed(() => backToFront(arrangement))

onMounted(() => director.direct(arrangement))

onUpdated(() => {
  input.checkHold()
  director.direct(arrangement)
})
</script>

<template>
  <div
    ref="stage"
    data-testid="game-stage"
    class="relative h-full overflow-hidden select-none"
    @pointerdown.capture="input.clearPress"
    @dragstart.prevent
  >
    <div
      v-for="object in objects"
      :key="object.id"
      :ref="(el) => director.keepEl(object.id, el)"
      data-testid="game-stage__object"
      class="absolute top-0 left-0"
      @pointerdown.left="input.press(object.id)"
    >
      <component :is="object.component" v-bind="object.props" />
    </div>
  </div>
</template>
