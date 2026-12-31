<script setup lang="ts">
import LidArt from './lid-art.vue'
import { LID_DRAWING } from './lid-drawings'
import { LID_EDGE_FADE, LID_NUDGE, LID_SHIFT, NAME_SHIFT } from './lid-slide'
import { BODY, LID, LID_NAME, viewBoxOf } from './size'

type BoxLidProps = {
  name: string
}

const { name } = defineProps<BoxLidProps>()

const PLACE = {
  left: `${LID.x - BODY.x}px`,
  width: `${LID.width}px`,
  height: `${LID.height}px`
}
const NAME_PLACE = { top: `${LID_NAME.top}px`, fontSize: `${LID_NAME.size}px` }
</script>

<template>
  <div data-testid="box__lid" class="absolute top-0" :class="LID_NUDGE" :style="[PLACE, LID_SHIFT]">
    <svg
      :viewBox="viewBoxOf(LID_DRAWING.bounds)"
      aria-hidden="true"
      class="pointer-events-none absolute inset-0 size-full overflow-visible"
    >
      <path data-testid="box__lid-wood" :d="LID_DRAWING.wood" class="fill-(--box-lid)" />
      <path :d="LID_DRAWING.edge" class="fill-(--box-lid)" />
      <path :d="LID_DRAWING.edge" :style="LID_EDGE_FADE" class="fill-(--box-joint)" />
      <lid-art />
    </svg>
    <p
      data-testid="box__name"
      class="absolute inset-x-0 text-center font-display leading-none whitespace-nowrap text-box-ink"
      :style="[NAME_PLACE, NAME_SHIFT]"
    >
      {{ name }}
    </p>
  </div>
</template>
