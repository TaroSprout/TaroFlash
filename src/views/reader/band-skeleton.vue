<script lang="ts">
// Its height: the band's top gap and three lines of its text, a typical translation.
export const BAND_SKELETON_H = 96
</script>

<script setup lang="ts">
const LINE_WIDTHS = ['100%', '100%', '64%']
</script>

<template>
  <div
    data-testid="band-skeleton"
    class="flex shrink-0 flex-col justify-end pt-6 text-lg leading-[1.5]"
    :style="{ height: `${BAND_SKELETON_H}px` }"
  >
    <div
      v-for="(line_width, i) in LINE_WIDTHS"
      :key="i"
      data-testid="band-skeleton__line"
      class="flex h-[1lh] items-center"
      :style="{ width: line_width }"
    >
      <span class="shimmer relative h-[0.75em] w-full rounded-2 bg-skeleton opacity-60" />
    </div>
  </div>
</template>
