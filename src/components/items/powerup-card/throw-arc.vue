<script setup lang="ts">
import UiIcon from '@/components/ui-kit/icon.vue'
import { fluidSize } from './fluid'

type PowerupThrowArcProps = {
  icon: string
}

const { icon } = defineProps<PowerupThrowArcProps>()

const ARC_PATH = 'M -20 300 Q 70 -10 178.6 74.9'
const ARC_WIDTH = 36

const SUN = { small_px: 24, slope: 0.40816 }
const ICON = { small_px: 15, slope: 0.22959 }

const sun_size = fluidSize(SUN.small_px, SUN.slope)
const icon_size = fluidSize(ICON.small_px, ICON.slope)

const sun_style = { width: sun_size, height: sun_size }
const icon_style = { width: icon_size, height: icon_size }
</script>

<template>
  <div class="absolute inset-0">
    <svg viewBox="0 0 248 288" preserveAspectRatio="none" class="absolute inset-0 size-full">
      <path :d="ARC_PATH" :stroke-width="ARC_WIDTH" fill="none" class="stroke-(--pu-deep)" />
    </svg>

    <div
      data-testid="powerup-card__sun"
      class="absolute top-[26%] left-[72%] -translate-1/2 rounded-full bg-yellow-500"
      :style="sun_style"
    />

    <ui-icon
      data-testid="powerup-card__icon"
      :src="icon"
      class="absolute top-[26%] left-[72%] -translate-1/2 text-(--pu-deep)"
      :style="icon_style"
    />
  </div>
</template>
