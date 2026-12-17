<script setup lang="ts">
import type { MoonKey } from '@shared/moons'
import MoonStar from './moon-star.vue'

type MoonPhaseProps = {
  moon: MoonKey
  active: boolean
}

const { moon, active } = defineProps<MoonPhaseProps>()

const DISC_FILLS: Record<MoonKey, string> = {
  new_moon: 'fill-(--phase-new)',
  crescent: 'fill-(--phase-unlit)',
  full_moon: 'fill-(--phase-lit)',
  waning_moon: 'fill-(--phase-unlit)',
  eclipse: 'fill-(--phase-lit)',
  blue_moon: 'fill-(--phase-blue)'
}
</script>

<template>
  <g
    data-testid="moon-card__phase"
    :data-moon="moon"
    :data-active="active"
    :transform="active ? 'scale(1)' : 'scale(.7)'"
    class="moon-phase"
  >
    <circle r="11.25" :class="DISC_FILLS[moon]" />

    <path
      v-if="moon === 'crescent'"
      d="M0-11.25A11.25 11.25 0 0 1 0 11.25A3.94 11.25 0 0 0 0-11.25Z"
      class="fill-(--phase-lit)"
    />

    <path
      v-else-if="moon === 'waning_moon'"
      d="M0-11.25A11.25 11.25 0 0 0 0 11.25A4.5 11.25 0 0 0 0-11.25Z"
      class="fill-(--phase-lit)"
    />

    <circle v-else-if="moon === 'eclipse'" r="7.875" class="fill-(--phase-dark)" />

    <moon-star
      v-else-if="moon === 'new_moon' && active"
      :x="3.35"
      :y="-15.8"
      :size="13.6"
      class="fill-white"
    />
  </g>
</template>

<style scoped>
.moon-phase[data-active='true'] {
  --phase-lit: var(--color-yellow-500);
  --phase-unlit: var(--color-moon-unlit);
  --phase-new: var(--color-moon-unlit);
  --phase-blue: var(--color-blue-500);
  --phase-dark: var(--color-moon-void);
}

.moon-phase[data-active='false'] {
  --phase-lit: var(--color-moon-dim-lit);
  --phase-unlit: var(--color-moon-dim-unlit);
  --phase-new: var(--color-moon-dim-new);
  --phase-blue: var(--color-moon-dim-blue);
  --phase-dark: var(--color-moon-sky);
}
</style>
