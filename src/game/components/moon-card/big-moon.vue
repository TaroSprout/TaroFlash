<script setup lang="ts">
import type { MoonKey } from '@shared/moons'
import { BIG_MOONS, ECLIPSE_FLAMES, MOON_CENTRE } from './drawings'
import MoonDisc from './moon-disc.vue'

type BigMoonProps = {
  moon: MoonKey
}

const { moon } = defineProps<BigMoonProps>()
</script>

<template>
  <svg data-testid="moon-card__moon" viewBox="0 0 280 320" aria-hidden="true">
    <rect width="280" height="320" class="fill-moon-card-sky" />
    <path v-if="moon === 'eclipse'" :d="ECLIPSE_FLAMES" class="fill-moon-card-lit" />
    <moon-disc :drawing="BIG_MOONS[moon]" :x="MOON_CENTRE.x" :y="MOON_CENTRE.y" />
  </svg>
</template>
