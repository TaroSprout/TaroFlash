<script setup lang="ts">
import { computed } from 'vue'
import { injectReaderLayout } from './composables/reader-layout'

// The controls' shape: play, skip back and forward, the track (its times either side
// when the layout keeps them inline), and settings.
const layout = injectReaderLayout()
const inline_times = computed(() => layout.value.scrubber === 'inline')
const full = computed(() => layout.value.controls === 'full')
</script>

<template>
  <div
    data-testid="controls-skeleton"
    class="flex w-full min-w-0 items-center"
    :class="layout.compact ? 'gap-3' : 'gap-4'"
  >
    <template v-if="full">
      <span class="shimmer relative size-9 shrink-0 rounded-full bg-skeleton" />
      <span class="shimmer relative size-6 shrink-0 rounded-full bg-skeleton" />
      <span class="shimmer relative size-6 shrink-0 rounded-full bg-skeleton" />
    </template>

    <div class="relative flex min-w-0 flex-1 items-center gap-3">
      <span
        v-if="inline_times"
        data-testid="controls-skeleton__time"
        class="shimmer relative h-3 w-7 shrink-0 rounded-2 bg-skeleton"
      />
      <span class="shimmer relative h-2.5 min-w-0 flex-1 rounded-full bg-skeleton" />
      <span
        v-if="inline_times"
        data-testid="controls-skeleton__time"
        class="shimmer relative h-3 w-11 shrink-0 rounded-2 bg-skeleton"
      />

      <div
        v-else
        data-testid="controls-skeleton__labels"
        class="absolute inset-x-0 top-full mt-2 flex justify-between"
      >
        <span class="shimmer relative h-3 w-7 rounded-2 bg-skeleton" />
        <span class="shimmer relative h-3 w-11 rounded-2 bg-skeleton" />
      </div>
    </div>

    <span v-if="full" class="shimmer relative size-6 shrink-0 rounded-3 bg-skeleton" />
  </div>
</template>
