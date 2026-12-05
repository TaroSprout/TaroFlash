<script setup lang="ts">
import UiIcon from '@/components/ui-kit/icon.vue'
import { fluidSize } from './fluid'

type PowerupConcentricRingsProps = {
  icon: string
}

type Ring = {
  steps: number
  ink: 'base' | 'deep'
}

const { icon } = defineProps<PowerupConcentricRingsProps>()

const RINGS: Ring[] = [
  { steps: 7, ink: 'base' },
  { steps: 6, ink: 'deep' },
  { steps: 5, ink: 'base' },
  { steps: 4, ink: 'deep' },
  { steps: 3, ink: 'base' },
  { steps: 2, ink: 'deep' }
]

const STEP_PX = 7.133
const STEP_SLOPE = 0.11918

const sun_size = fluidSize(24.46, 0.41453)
const icon_size = fluidSize(16.3, 0.2487)

const sun_style = { width: sun_size, height: sun_size }
const icon_style = { width: icon_size, height: icon_size }

function ringStyle(ring: Ring) {
  const size = fluidSize(2 * ring.steps * STEP_PX, 2 * ring.steps * STEP_SLOPE)

  return { width: size, height: size }
}
</script>

<template>
  <div class="absolute inset-0 bg-(--pu-deep)">
    <div
      v-for="ring in RINGS"
      :key="ring.steps"
      class="absolute top-1/2 left-1/2 -translate-1/2 rounded-full"
      :class="ring.ink === 'base' ? 'bg-(--pu-base)' : 'bg-(--pu-deep)'"
      :style="ringStyle(ring)"
    />

    <div
      data-testid="powerup-card__sun"
      class="absolute top-1/2 left-1/2 -translate-1/2 rounded-full bg-yellow-500"
      :style="sun_style"
    />

    <ui-icon
      data-testid="powerup-card__icon"
      :src="icon"
      class="absolute top-1/2 left-1/2 -translate-1/2 text-(--pu-deep)"
      :style="icon_style"
    />
  </div>
</template>
