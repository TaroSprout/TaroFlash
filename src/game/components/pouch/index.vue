<script setup lang="ts">
import closed from './closed.svg?url'

const POUCH_SIZE = 160
</script>

<template>
  <div data-testid="pouch" :style="{ width: `${POUCH_SIZE}px`, height: `${POUCH_SIZE}px` }">
    <img :src="closed" alt="" class="size-full" />
  </div>
</template>
