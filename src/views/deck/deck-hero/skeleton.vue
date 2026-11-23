<script setup lang="ts">
import Card from '@/components/card/index.vue'
import { SKELETON_COVER } from '@/utils/cover'
</script>

<template>
  <div
    data-testid="deck-hero-skeleton"
    class="flex max-w-full flex-col items-center gap-3 content-msm:w-full content-msm:gap-6 content-msm:flex-col content-msm:items-start"
  >
    <card
      class="w-(--card-w-md) side-dock:[@media(height<450px)]:w-[128px]"
      side="cover"
      shimmer
      :cover_config="SKELETON_COVER"
    />

    <div
      data-testid="deck-hero-skeleton__details"
      class="flex flex-col items-center gap-2 content-msm:items-start"
    >
      <div class="h-4 w-64 rounded-2 bg-skeleton"></div>
      <div class="h-4 w-52 rounded-2 bg-skeleton"></div>
      <div class="h-4 w-24 rounded-2 bg-skeleton"></div>
    </div>
  </div>
</template>
