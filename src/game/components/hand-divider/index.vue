<script setup lang="ts">
import line from './line.svg?url'
import { HAND_DIVIDER } from './size'
</script>

<template>
  <div
    data-testid="hand-divider"
    :style="{ width: `${HAND_DIVIDER.width}px`, height: `${HAND_DIVIDER.height}px` }"
  >
    <img :src="line" alt="" class="size-full" />
  </div>
</template>
