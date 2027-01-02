<script setup lang="ts">
import { computed, onMounted, onUpdated, useTemplateRef } from 'vue'
import { backToFront, type Arrangement, type Row, type StageObject } from './arrangement'
import { clearRows } from './clear-rows'
import { useDirector } from './director'
import { useStageInput } from './input'
import { NO_OBSTACLE, useObstacle, type Obstacle } from './obstacle'
import type { Spot } from './spots'

type GameStageProps = {
  arrangement: Arrangement
  row?: Row | null
  obstacle?: Obstacle
  isCovered?: (spot: Spot, slid: number) => boolean
}

const {
  arrangement,
  row = null,
  obstacle = NO_OBSTACLE,
  isCovered = () => false
} = defineProps<GameStageProps>()

defineSlots<{ between?: () => unknown }>()

const BETWEEN = Symbol('between')

const stage = useTemplateRef<HTMLElement>('stage')
const slide = useObstacle(stage)
const director = useDirector(slide)
const rows = clearRows(slide)
const input = useStageInput(stage, director, {
  arrangement: () => laid.value,
  row: () => cleared_row.value
})

const laid = computed(() => rows.clearAll(arrangement))
const cleared_row = computed(() => row && rows.clear(row))

const is_dimmed = computed(() => laid.value.some((object) => object.is_floating))

const entries = computed(() => {
  const resting = laid.value.filter((object) => !object.is_floating)
  const floating = laid.value.filter((object) => object.is_floating)

  return [...entriesOf(resting), { key: BETWEEN, object: null }, ...entriesOf(floating)]
})

onMounted(arrange)

onUpdated(() => {
  arrange()
  input.checkHold()
})

function arrange() {
  director.direct(laid.value)
  slide.meet(obstacle)
}

function entriesOf(objects: Arrangement) {
  return backToFront(objects).map((object) => ({ key: object.id, object }))
}

function pressObject({ id, ride }: StageObject, event: PointerEvent) {
  if (!ride || !isUnderCover(event)) input.press(id)
}

function pressCloth(event: PointerEvent) {
  if (!isUnderCover(event)) input.pressCloth()
}

function scroll(event: WheelEvent) {
  if (!isUnderCover(event)) input.scroll(event)
}

function isUnderCover({ clientX, clientY }: MouseEvent): boolean {
  const { slid } = slide.now()

  return isCovered({ x: clientX, y: clientY }, slid)
}
</script>

<template>
  <div
    ref="stage"
    data-testid="game-stage"
    class="relative h-full overflow-hidden transition-[--table-dim] duration-300 ease-out select-none motion-reduce:transition-none"
    :style="{ '--table-dim': is_dimmed ? 1 : 0 }"
    @pointerdown.capture="input.clearPress"
    @pointerdown.left.self="pressCloth"
    @dragstart.prevent
    @wheel="scroll"
  >
    <div
      v-for="{ key, object } in entries"
      :key="key"
      :ref="(el) => object && director.keepEl(object.id, el)"
      :data-testid="object ? 'game-stage__object' : 'game-stage__between'"
      class="absolute"
      :class="object ? 'top-0 left-0' : 'pointer-events-none inset-0'"
      @pointerdown.left="object && pressObject(object, $event)"
    >
      <component :is="object.component" v-if="object" v-bind="object.props" />
      <template v-else>
        <slot name="between" />
        <div
          data-testid="game-stage__dim"
          class="absolute inset-0 bg-table-dim opacity-(--table-dim)"
        />
      </template>
    </div>
  </div>
</template>
