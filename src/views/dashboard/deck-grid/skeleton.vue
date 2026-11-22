<script setup lang="ts">
import { computed } from 'vue'
import Card from '@/components/card/index.vue'
import { SKELETON_COVER } from '@/utils/cover'
import { useColumnWidth } from '@/layout-context'

type DeckGridSkeletonProps = {
  count?: number
}

const { count = 12 } = defineProps<DeckGridSkeletonProps>()

// Mirrors the real grid's per-breakpoint cell width (use-deck-grid.ts cardWidthPx).
const is_md = useColumnWidth('content').atLeast('--column-content-md')
const card_width = computed(() => (is_md.value ? 'w-(--card-w-sm)' : 'w-(--card-w-xs)'))
</script>

<template>
  <div data-testid="deck-grid-skeleton" class="flex gap-x-3 gap-y-8 flex-wrap">
    <card
      v-for="n in count"
      :key="n"
      side="cover"
      :class="card_width"
      shimmer
      :cover_config="SKELETON_COVER"
    />
  </div>
</template>
