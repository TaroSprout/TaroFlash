<script setup lang="ts">
import UiIcon from '@/components/ui-kit/icon.vue'
import { fluidOffset, fluidSize } from './fluid'

type PowerupHorizonProps = {
  icon: string
}

const { icon } = defineProps<PowerupHorizonProps>()

const sun_size = fluidSize(38.72, 0.67362)
const icon_size = fluidSize(13.25, 0.23318)

const sun_style = { width: sun_size, height: sun_size }
const icon_style = {
  width: icon_size,
  height: icon_size,
  top: `calc(62% - ${fluidOffset(8.91, 0.15494)})`
}
</script>

<template>
  <div class="absolute inset-0">
    <div
      data-testid="powerup-card__sun"
      class="absolute top-[62%] left-1/2 -translate-1/2 rounded-full bg-yellow-500"
      :style="sun_style"
    />

    <div class="absolute inset-x-0 top-[62%] bottom-0 bg-(--pu-deep)" />

    <ui-icon
      data-testid="powerup-card__icon"
      :src="icon"
      class="absolute left-1/2 -translate-1/2 text-(--pu-deep)"
      :style="icon_style"
    />
  </div>
</template>
