<script setup lang="ts">
import type { MoonKey } from '@shared/moons'
import MoonStar from './moon-star.vue'

type MoonFaceProps = {
  moon: MoonKey
}

const { moon } = defineProps<MoonFaceProps>()

const BASE_FILLS: Record<MoonKey, string> = {
  new_moon: 'fill-moon-unlit',
  crescent: 'fill-moon-unlit',
  full_moon: 'fill-yellow-500',
  waning_moon: 'fill-moon-unlit',
  eclipse: 'fill-yellow-500',
  blue_moon: 'fill-blue-500'
}

const ECLIPSE_FLARES = [
  {
    transform: 'translate(222.5 140.35)',
    d: 'M2.07 0C10.92 10.36 17.18 22.62 18.16 41.39 13.77 35.69 8.32 34.55 0 39.95Z'
  },
  {
    transform: 'translate(42.4 167.35)',
    d: 'M26.71 37.34C15.93 30.69 7.15 21.57 0 5.25 4.61 8.82 8.37 8.01 12.35 0Z'
  },
  {
    transform: 'translate(44.46 117.95)',
    d: 'M9.55 36.93C3.08 26.9-.92 15.78.18 0 3.64 5.39 8.47 7.11 16.67 3.75Z'
  }
]

const GLINT_STARS = [
  { x: 230, y: 41, size: 16 },
  { x: 217, y: 31, size: 8 },
  { x: 247, y: 66, size: 8 }
]
</script>

<template>
  <g>
    <template v-if="moon === 'eclipse'">
      <path
        v-for="flare in ECLIPSE_FLARES"
        :key="flare.transform"
        :transform="flare.transform"
        :d="flare.d"
        class="fill-yellow-500"
      />
    </template>

    <circle cx="140" cy="156" r="88" :class="BASE_FILLS[moon]" />

    <moon-star v-if="moon === 'new_moon'" :x="223" :y="37" :size="26" class="fill-white" />

    <path
      v-else-if="moon === 'crescent'"
      d="M140 68A88 88 0 0 1 140 244A51.04 88 0 0 0 140 68Z"
      transform="rotate(-28 140 156)"
      class="fill-yellow-500"
    />

    <path
      v-else-if="moon === 'waning_moon'"
      d="M140 68A88 88 0 0 0 140 244A48.4 88 0 0 0 140 68Z"
      class="fill-yellow-500"
    />

    <circle v-else-if="moon === 'eclipse'" cx="140" cy="156" r="68" class="fill-moon-void" />

    <template v-else-if="moon === 'blue_moon'">
      <moon-star
        v-for="star in GLINT_STARS"
        :key="`${star.x}-${star.y}`"
        :x="star.x"
        :y="star.y"
        :size="star.size"
        class="fill-moon-glint"
      />
    </template>
  </g>
</template>
