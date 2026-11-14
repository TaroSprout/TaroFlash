<script setup lang="ts">
import Card from '@/components/card/index.vue'
import { SKELETON_COVER } from '@/utils/cover'
</script>

<template>
  <div
    data-testid="deck-hero-skeleton"
    class="flex max-w-full flex-col items-center gap-6 side-dock:flex-row side-dock:items-end side-dock:max-content-2xs:flex-col side-dock:max-content-2xs:items-start side-dock:max-content-2xs:gap-4 desktop:w-max desktop:flex-col desktop:items-start"
  >
    <card
      class="w-(--card-w-md) side-dock:w-[200px] side-dock:[@media(height<450px)]:w-[128px] side-dock:max-content-2xs:w-[220px]"
      side="cover"
      shimmer
      :cover_config="SKELETON_COVER"
    />

    <div
      data-testid="deck-hero-skeleton__details"
      class="flex flex-col items-center gap-2 side-dock:items-start desktop:items-start"
    >
      <div class="h-4 w-64 rounded-2 bg-skeleton"></div>
      <div class="h-4 w-52 rounded-2 bg-skeleton"></div>
      <div class="h-4 w-24 rounded-2 bg-skeleton"></div>
    </div>
  </div>
</template>
