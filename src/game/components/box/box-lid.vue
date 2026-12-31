<script setup lang="ts">
import { computed } from 'vue'
import LidArt from './lid-art.vue'
import { LID_DRAWINGS } from './lid-drawings'
import { BOX_LOOKS, viewBoxOf, type BoxLook } from './looks'

type BoxLidProps = {
  look: BoxLook
  name: string
}

const { look, name } = defineProps<BoxLidProps>()

const size = computed(() => BOX_LOOKS[look])
const drawing = computed(() => LID_DRAWINGS[look])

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
  <div data-testid="box__lid" class="absolute" :style="place">
    <svg
      :viewBox="viewBoxOf(drawing.bounds)"
      aria-hidden="true"
      class="pointer-events-none absolute inset-0 size-full overflow-visible"
    >
      <path data-testid="box__lid-wood" :d="drawing.wood" class="fill-(--box-lid)" />
      <path v-if="drawing.edge" :d="drawing.edge" class="fill-(--box-joint)" />
      <lid-art :look="look" />
    </svg>
    <p
      data-testid="box__name"
      class="absolute inset-x-0 -translate-y-1/2 text-center font-display leading-none whitespace-nowrap text-box-ink"
      :style="{ top: `${size.name.top}px`, fontSize: `${size.name.size}px` }"
    >
      {{ name }}
    </p>
  </div>
</template>
