<script setup lang="ts">
import faint from './faint.svg?url'
import { BOXES_ICON } from './size'
</script>

<template>
  <div
    data-testid="boxes-icon"
    :style="{ width: `${BOXES_ICON.width}px`, height: `${BOXES_ICON.height}px` }"
  >
    <img :src="faint" alt="" class="size-full" />
  </div>
</template>
