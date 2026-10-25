<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue'
import { useReaderLayout } from './composables/reader-layout'
import { dockStyle, paddingStyle, READER_FRAME_CLASS, readerVars } from '@/utils/reader/layout'
import { SPREAD_GAP } from '@/utils/reader/spread'
import PageSkeleton from './page-skeleton.vue'
import BandSkeleton, { BAND_SKELETON_H } from './band-skeleton.vue'
import ControlsSkeleton from './controls-skeleton.vue'

// Laid out by the reader's own layout spec from the viewport it measures, so it is
// the reader's spread, padding, rows, band and controls before any text is in.
const viewport = useTemplateRef<HTMLElement>('viewport')
const width = ref(0)
const height = ref(0)

const layout = useReaderLayout({ width, height })

const primary_style = computed(() =>
  paddingStyle(layout.value.primary_padding, 'var(--reader-controls-h)')
)
const secondary_style = computed(() => paddingStyle(layout.value.secondary_padding))
const primary_rows_h = computed(() => layout.value.reduced_height - BAND_SKELETON_H)

let observer: ResizeObserver | undefined

onMounted(() => {
  observer = new ResizeObserver(([entry]) => {
    width.value = Math.round(entry.contentRect.width)
    height.value = Math.round(entry.contentRect.height)
  })
  observer.observe(viewport.value!)
})

onBeforeUnmount(() => observer?.disconnect())
</script>

<template>
  <div data-testid="reader-skeleton" :class="READER_FRAME_CLASS" :style="readerVars(layout)">
    <div ref="viewport" data-testid="reader-skeleton__viewport" class="relative min-h-0 flex-1">
      <div
        v-if="width > 0"
        data-testid="reader-skeleton__spread"
        class="flex h-full"
        :style="{ gap: `${SPREAD_GAP}px` }"
      >
        <div
          data-testid="reader-skeleton__primary"
          class="flex h-full flex-col"
          :style="{ ...primary_style, width: `${layout.page_width}px` }"
        >
          <page-skeleton class="min-h-0 flex-1" :height="primary_rows_h" />
          <band-skeleton class="mb-(--reader-feather)" />
        </div>

        <div
          v-if="layout.two_page"
          data-testid="reader-skeleton__secondary"
          class="h-full"
          :style="{ ...secondary_style, width: `${layout.page_width}px` }"
        >
          <page-skeleton :height="layout.full_height" />
        </div>
      </div>

      <div
        v-if="width > 0"
        class="absolute bottom-0 left-0 flex h-(--reader-controls-h) items-center"
        :style="dockStyle(layout)"
      >
        <controls-skeleton />
      </div>
    </div>
  </div>
</template>
