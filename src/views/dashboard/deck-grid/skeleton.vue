<script setup lang="ts">
import Card from '@/components/card/index.vue'
import { SKELETON_COVER } from '@/utils/cover'

type DeckGridSkeletonProps = {
  count?: number
}

const { count = 12 } = defineProps<DeckGridSkeletonProps>()
</script>

<template>
  <div
    data-testid="deck-grid-skeleton"
    class="card-grid [--card-grid-gap-x:--spacing(3)] [--card-grid-gap-y:--spacing(8)]"
  >
    <card v-for="n in count" :key="n" side="cover" shimmer :cover_config="SKELETON_COVER" />
  </div>
</template>
