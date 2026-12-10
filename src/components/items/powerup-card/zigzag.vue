<script setup lang="ts">
import UiIcon from '@/components/ui-kit/icon.vue'
import { fluidOffset, fluidSize } from './fluid'

type PowerupZigzagProps = {
  icon: string
}

const { icon } = defineProps<PowerupZigzagProps>()

const RANGE_POINTS = '0,288 0,198 38,162 76,194 112,156 150,186 190,166 226,192 248,178 248,288'
const SUN_POINTS = '104,288 168,180 232,288'

const ICON = { small_px: 22.42, slope: 0.35233, top_px: 7.13, top_slope: 0.17041 }

const icon_size = fluidSize(ICON.small_px, ICON.slope)

const icon_style = {
  width: icon_size,
  height: icon_size,
  top: fluidOffset(ICON.top_px, ICON.top_slope)
}
</script>

<template>
  <div class="absolute inset-0">
    <svg viewBox="0 0 248 288" preserveAspectRatio="none" class="absolute inset-0 size-full">
      <polygon :points="RANGE_POINTS" class="fill-(--pu-deep)" />
      <polygon data-testid="powerup-card__sun" :points="SUN_POINTS" class="fill-yellow-500" />
    </svg>

    <ui-icon
      data-testid="powerup-card__icon"
      :src="icon"
      class="absolute left-1/2 -translate-x-1/2 text-white"
      :style="icon_style"
    />
  </div>
</template>
