<script setup lang="ts">
import closed from './closed.svg?url'
import { POUCH_SIZE } from './size'
</script>

<template>
  <div data-testid="pouch" :style="{ width: `${POUCH_SIZE}px`, height: `${POUCH_SIZE}px` }">
    <img :src="closed" alt="" class="size-full" />
  </div>
</template>
