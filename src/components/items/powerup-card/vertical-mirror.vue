<script setup lang="ts">
import UiIcon from '@/components/ui-kit/icon.vue'
import { fluidOffset, fluidSize } from './fluid'

type PowerupVerticalMirrorProps = {
  icon: string
}

const { icon } = defineProps<PowerupVerticalMirrorProps>()

const seam_size = fluidSize(10.19, 0.17618)
const icon_size = fluidSize(17.14, 0.30666)
const icon_inset = fluidOffset(12.24, 0.25386)

const seam_style = { width: seam_size, height: seam_size }
const upper_icon_style = { width: icon_size, height: icon_size, left: icon_inset }
const lower_icon_style = { width: icon_size, height: icon_size, right: icon_inset }
</script>

<template>
  <div class="absolute inset-0">
    <div class="absolute inset-y-0 right-0 w-1/2 bg-(--pu-deep)" />

    <div
      data-testid="powerup-card__sun"
      class="absolute top-1/2 left-1/2 -translate-1/2 rounded-full bg-yellow-500"
      :style="seam_style"
    />

    <ui-icon
      data-testid="powerup-card__icon"
      :src="icon"
      class="absolute top-[30%] -translate-1/2 text-white"
      :style="upper_icon_style"
    />

    <ui-icon
      data-testid="powerup-card__icon"
      :src="icon"
      class="absolute bottom-[30%] translate-1/2 rotate-180 text-white"
      :style="lower_icon_style"
    />
  </div>
</template>
