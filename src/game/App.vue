<script setup lang="ts">
import { defineAsyncComponent } from 'vue'
import { GameStage } from './stage'

const SampleRound = import.meta.env.DEV
  ? defineAsyncComponent(() => import('./dev/sample-round.vue'))
  : null
</script>

<template>
  <component :is="SampleRound" v-if="SampleRound" />
  <game-stage v-else :arrangement="[]" />
</template>
