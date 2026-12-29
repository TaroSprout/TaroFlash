<script setup lang="ts">
import { GameStage, type Arrangement } from './stage'

const arrangement: Arrangement = []
</script>

<template>
  <game-stage :arrangement="arrangement" />
</template>
