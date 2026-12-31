<script setup lang="ts">
import faint from './faint.svg?url'
import { HAND_ICON } from './size'
</script>

<template>
  <div
    data-testid="hand-icon"
    :style="{ width: `${HAND_ICON.width}px`, height: `${HAND_ICON.height}px` }"
  >
    <img :src="faint" alt="" class="size-full" />
  </div>
</template>
