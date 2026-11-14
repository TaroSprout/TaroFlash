<script setup lang="ts">
import Card from '@/components/card/index.vue'
import { SKELETON_COVER } from '@/utils/cover'
import { useCardGrid, useCardGridAlign } from './use-card-grid'
import { type CardGridSize } from '@/views/deck/composables/view-shell'

type CardGridSkeletonProps = {
  shimmer?: boolean
  size?: CardGridSize
  count?: number
}

const { shimmer = true, size = 'md', count = 40 } = defineProps<CardGridSkeletonProps>()

const align = useCardGridAlign()
const { grid_style, grid_classes } = useCardGrid(() => size, 0, 0, align)
</script>

<template>
  <div
    data-testid="card-grid-skeleton"
    class="w-full h-full content-md:min-h-0 overflow-hidden py-2"
  >
    <div
      data-testid="card-grid-skeleton__grid"
      class="opacity-30"
      :class="grid_classes"
      :style="grid_style"
    >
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
