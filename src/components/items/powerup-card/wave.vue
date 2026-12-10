<script setup lang="ts">
import UiIcon from '@/components/ui-kit/icon.vue'
import { fluidOffset, fluidSize } from './fluid'

type PowerupWaveProps = {
  icon: string
}

type Swell = {
  top_px: number
  slope: number
  sun: boolean
}

const { icon } = defineProps<PowerupWaveProps>()

const SWELLS: Swell[] = [
  { top_px: 29.4, slope: 0.62042, sun: false },
  { top_px: 37.55, slope: 0.70328, sun: true },
  { top_px: 45.7, slope: 0.78614, sun: false }
]

const WAVE = { small_px: 15.39, slope: 0.15735 }
const ICON = { small_px: 22.42, slope: 0.35233, top_px: 8.36, top_slope: 0.24306 }

const wave_size = fluidSize(WAVE.small_px, WAVE.slope)
const icon_size = fluidSize(ICON.small_px, ICON.slope)

const field_style = { '--pu-wave-size': wave_size }
const icon_style = {
  width: icon_size,
  height: icon_size,
  top: fluidOffset(ICON.top_px, ICON.top_slope)
}

function swellStyle(swell: Swell) {
  return { top: fluidOffset(swell.top_px, swell.slope) }
}
</script>

<template>
  <div class="absolute inset-0" :style="field_style">
    <div
      v-for="swell in SWELLS"
      :key="swell.top_px"
      :data-testid="swell.sun ? 'powerup-card__sun' : undefined"
      class="absolute inset-x-0 bottom-0 wave-top-[length:var(--pu-wave-size)]"
      :class="swell.sun ? 'bg-yellow-500' : 'bg-(--pu-deep)'"
      :style="swellStyle(swell)"
    />

    <ui-icon
      data-testid="powerup-card__icon"
      :src="icon"
      class="absolute left-1/2 -translate-x-1/2 text-white"
      :style="icon_style"
    />
  </div>
</template>
