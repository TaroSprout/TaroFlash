<script setup lang="ts">
import { computed } from 'vue'
import type { MoonKey } from '@shared/moons'
import { IDLE_PHASES, OWN_PHASES, PHASES } from './drawings'
import MoonDisc from './moon-disc.vue'
import { MOON_RING } from './ring'

type MoonRingProps = {
  moon: MoonKey
}

const { moon } = defineProps<MoonRingProps>()

const phases = computed(() =>
  PHASES.map((phase) => {
    const active = phase.moon === moon
    const drawings = active ? OWN_PHASES : IDLE_PHASES

    return { ...phase, active, drawing: drawings[phase.moon] }
  })
)
</script>

<template>
  <svg data-testid="moon-card__ring" viewBox="0 0 280 320" aria-hidden="true">
    <path
      data-testid="moon-card__ring-line"
      :d="MOON_RING[moon]"
      stroke-width="3.1"
      stroke-linecap="round"
      fill="none"
      class="stroke-moon-card-ring"
    />
    <g
      v-for="phase in phases"
      :key="phase.moon"
      data-testid="moon-card__phase"
      :data-moon="phase.moon"
      :data-active="phase.active"
    >
      <moon-disc :drawing="phase.drawing" :x="phase.x" :y="phase.y" />
    </g>
  </svg>
</template>
