<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import Card from '@/components/card/index.vue'
import { SKELETON_COVER } from '@/utils/cover'
import { useColumnWidth } from '@/composables/ui/column-width'

type DeckGridSkeletonProps = {
  count?: number
}

const { count = 12 } = defineProps<DeckGridSkeletonProps>()

// Mirrors the real grid's per-breakpoint cell width (use-deck-grid.ts cardWidthPx).
const root = useTemplateRef<HTMLElement>('root')
const is_md = useColumnWidth(root, 'content').atLeast('--column-content-md')
const card_width = computed(() => (is_md.value ? 'w-(--card-w-sm)' : 'w-(--card-w-xs)'))
</script>

<template>
  <div ref="root" data-testid="deck-grid-skeleton" class="flex gap-x-3 gap-y-8 flex-wrap">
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
