<script setup lang="ts">
import type { MoonDrawing } from './drawings'

type MoonDiscProps = {
  drawing: MoonDrawing
  x: number
  y: number
}

const { drawing, x, y } = defineProps<MoonDiscProps>()
</script>

<template>
  <g>
    <circle
      data-testid="moon-card__disc"
      :cx="x"
      :cy="y"
      :r="drawing.disc.r"
      :class="drawing.disc.fill"
    />
    <path v-if="drawing.lit" :d="drawing.lit.d" :class="drawing.lit.fill" />
    <circle v-if="drawing.core" :cx="x" :cy="y" :r="drawing.core.r" :class="drawing.core.fill" />
    <circle
      v-if="drawing.edge"
      :cx="x"
      :cy="y"
      :r="drawing.edge.r"
      :stroke-width="drawing.edge.width"
      fill="none"
      class="stroke-moon-card-edge"
    />
  </g>
</template>
