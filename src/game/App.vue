<script setup lang="ts">
import { defineAsyncComponent } from 'vue'
import Game from './game.vue'

const SampleRound = import.meta.env.DEV
  ? defineAsyncComponent(() => import('./dev/sample-round.vue'))
  : null
</script>

<template>
  <component :is="SampleRound" v-if="SampleRound" :opens_at="{ at: 'table' }" />
  <game v-else :opens_at="{ at: 'start' }" :open-scene="() => null" />
</template>
