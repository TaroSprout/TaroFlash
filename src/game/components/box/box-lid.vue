<script setup lang="ts">
import { computed } from 'vue'
import LidArt from './lid-art.vue'
import { LID_DRAWING } from './lid-drawings'
import { LID_EDGE_FADE, LID_NUDGE, LID_SHIFT, NAME_SHIFT } from './lid-slide'
import { BOX_LOOKS, viewBoxOf, type BoxLook } from './looks'

type BoxLidProps = {
  look: BoxLook
  name: string
}

const { look, name } = defineProps<BoxLidProps>()

const size = computed(() => BOX_LOOKS[look])

const place = computed(() => {
  const { lid, wood } = size.value

  return {
    left: `${lid.x - wood.x}px`,
    top: `${lid.y - wood.y}px`,
    width: `${lid.width}px`,
    height: `${lid.height}px`
  }
})
</script>

<template>
  <div data-testid="box__lid" class="absolute" :class="LID_NUDGE" :style="[place, LID_SHIFT]">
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
      :style="[{ top: `${size.name.top}px`, fontSize: `${size.name.size}px` }, NAME_SHIFT]"
    >
      {{ name }}
    </p>
  </div>
</template>
