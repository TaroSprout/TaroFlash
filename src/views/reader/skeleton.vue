<script setup lang="ts">
import { computed, inject, toRef, onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue'
import { readerLayoutKey, useReaderLayout } from './composables/reader-layout'
import { provideColumn, useColumnWidth } from '@/layout-context'
import {
  dockStyle,
  paddingStyle,
  READER_BOX_CLASS,
  READER_FRAME_CLASS,
  readerVars
} from '@/utils/reader/layout'
import { SPREAD_GAP } from '@/utils/reader/spread'
import PageSkeleton from './page-skeleton.vue'
import BandSkeleton, { BAND_SKELETON_H } from './band-skeleton.vue'
import ControlsSkeleton from './controls-skeleton.vue'

// Laid out by the reader's own layout spec from the viewport it measures, so it is
// the reader's spread, padding, rows, band and controls before any text is in.
const root = useTemplateRef<HTMLElement>('root')
const viewport = useTemplateRef<HTMLElement>('viewport')
const reader_layout = inject(readerLayoutKey, null)
const column = reader_layout ? useColumnWidth('reader') : provideColumn(root, 'reader')
const { width: reader_width } = column
const height = ref(0)
const width = toRef(() => Math.round(reader_width.value))
const layout = reader_layout ?? useReaderLayout({ width, height, column })

const primary_style = computed(() =>
  paddingStyle(
    layout.value.primary_padding,
    'calc(var(--reader-controls-h) + var(--reader-controls-foot))'
  )
)
const secondary_style = computed(() => paddingStyle(layout.value.secondary_padding))
const primary_rows_h = computed(() => layout.value.reduced_height - BAND_SKELETON_H)

let observer: ResizeObserver | undefined

onMounted(() => {
  observer = new ResizeObserver(([entry]) => {
    height.value = Math.round(entry.contentRect.height)
  })
  observer.observe(viewport.value!)
})

onBeforeUnmount(() => observer?.disconnect())
</script>

<template>
  <div
    ref="root"
    data-testid="reader-skeleton"
    :data-column="reader_layout ? undefined : 'reader'"
    :class="reader_layout ? READER_BOX_CLASS : READER_FRAME_CLASS"
    :style="readerVars(layout)"
  >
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

      <div v-if="width > 0" class="absolute bottom-0 left-0" :style="dockStyle(layout)">
        <div class="mb-(--reader-controls-foot) flex h-(--reader-controls-h) items-center">
          <controls-skeleton />
        </div>
      </div>
    </div>
  </div>
</template>
