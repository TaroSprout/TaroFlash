<script setup lang="ts">
import Card from '@/components/card/index.vue'
import { SKELETON_COVER } from '@/utils/cover'

type CardGridSkeletonProps = {
  shimmer?: boolean
  count?: number
}

const { shimmer = true, count = 40 } = defineProps<CardGridSkeletonProps>()
</script>

<template>
  <div
    data-testid="card-grid-skeleton"
    class="w-full h-full content-md:min-h-0 overflow-hidden py-2"
  >
    <div data-testid="card-grid-skeleton__grid" class="card-grid opacity-30">
      <div
        v-for="n in count"
        :key="n"
        data-testid="card-grid-skeleton__item"
        class="relative aspect-card w-full"
      >
        <card side="cover" :shimmer="shimmer" :cover_config="SKELETON_COVER" />
      </div>
    </div>
  </div>
</template>
