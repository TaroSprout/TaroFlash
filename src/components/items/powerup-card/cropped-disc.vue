<script setup lang="ts">
import UiIcon from '@/components/ui-kit/icon.vue'
import { fluidOffset, fluidSize } from './fluid'

type PowerupCroppedDiscProps = {
  icon: string
}

const { icon } = defineProps<PowerupCroppedDiscProps>()

const ring_size = fluidSize(104.55, 1.87064)
const sun_size = fluidSize(85.84, 1.5359)
const icon_size = fluidSize(19.36, 0.33681)

const disc_centre = { right: fluidOffset(-0.41, 0.02742), top: fluidOffset(1.22, 0.02154) }

const ring_style = { ...disc_centre, width: ring_size, height: ring_size }
const sun_style = { ...disc_centre, width: sun_size, height: sun_size }
const icon_style = {
  width: icon_size,
  height: icon_size,
  left: fluidOffset(4.21, 0.11499),
  bottom: fluidOffset(3.77, 0.08529)
}
</script>

<template>
  <div class="absolute inset-0">
    <div
      class="absolute translate-x-1/2 -translate-y-1/2 rounded-full bg-(--pu-deep)"
      :style="ring_style"
    />

    <div
      data-testid="powerup-card__sun"
      class="absolute translate-x-1/2 -translate-y-1/2 rounded-full bg-yellow-500"
      :style="sun_style"
    />

    <ui-icon
      data-testid="powerup-card__icon"
      :src="icon"
      class="absolute text-white"
      :style="icon_style"
    />
  </div>
</template>
