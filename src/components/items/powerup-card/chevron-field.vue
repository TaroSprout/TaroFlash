<script setup lang="ts">
import UiIcon from '@/components/ui-kit/icon.vue'
import { fluidSize } from './fluid'

type PowerupChevronFieldProps = {
  icon: string
}

type Chevron = {
  points: string
  sun: boolean
}

const { icon } = defineProps<PowerupChevronFieldProps>()

const FIRST_APEX = -74.728
const APEX_STEP = 52.8525
const ROW_COUNT = 8
const SUN_ROW = 4

const CHEVRONS: Chevron[] = Array.from({ length: ROW_COUNT }, (_, row) => ({
  points: chevronPoints(FIRST_APEX + APEX_STEP * row),
  sun: row === SUN_ROW
}))

const badge_size = fluidSize(28.53, 0.4767)
const icon_size = fluidSize(17.32, 0.27461)

const field_style = {
  width: 'max(100%, 62.16px)',
  translate: '-50% calc(-50% + max(0px, calc(7.747px - (100cqi - 52px) * 0.03953)))'
}
const badge_style = { width: badge_size, height: badge_size }
const icon_style = { width: icon_size, height: icon_size }

function chevronPoints(apex: number): string {
  return [
    [0, apex + 74.4],
    [124, apex],
    [248, apex + 74.4],
    [248, apex + 100.826],
    [124, apex + 26.426],
    [0, apex + 100.826]
  ]
    .map(([x, y]) => `${x},${y}`)
    .join(' ')
}
</script>

<template>
  <div class="absolute inset-0">
    <svg
      viewBox="0 0 248 288"
      class="absolute top-1/2 left-1/2 aspect-[248/288] overflow-visible"
      :style="field_style"
    >
      <polygon
        v-for="chevron in CHEVRONS"
        :key="chevron.points"
        :data-testid="chevron.sun ? 'powerup-card__sun' : undefined"
        :points="chevron.points"
        :class="chevron.sun ? 'fill-yellow-500' : 'fill-(--pu-deep)'"
      />
    </svg>

    <div
      class="absolute top-1/2 left-1/2 -translate-1/2 rounded-full bg-white"
      :style="badge_style"
    />

    <ui-icon
      data-testid="powerup-card__icon"
      :src="icon"
      class="absolute top-1/2 left-1/2 -translate-1/2 text-(--pu-deep)"
      :style="icon_style"
    />
  </div>
</template>
