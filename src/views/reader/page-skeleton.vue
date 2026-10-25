<script setup lang="ts">
import { computed } from 'vue'
import { injectReaderLayout } from './composables/reader-layout'

type PageSkeletonProps = {
  // The height (px) its rows fill, whole rows only.
  height: number
}

const { height } = defineProps<PageSkeletonProps>()

// Rows a paragraph runs to, cycled, and how far across each paragraph's last row ends.
const PARAGRAPH_ROWS = [4, 3, 5, 2]
const LAST_ROW_WIDTHS = ['62%', '38%', '80%', '50%']

const layout = injectReaderLayout()

// The page's paragraphs as rows, set on the reader's line height with its half-line
// gap between paragraphs, stopping at the last row that fits whole.
const paragraphs = computed(() => {
  const line = layout.value.type.size * 2.5
  const result: string[][] = []
  let used = 0

  for (let p = 0; used + line <= height; p++) {
    const count = PARAGRAPH_ROWS[p % PARAGRAPH_ROWS.length]
    const rows: string[] = []
    for (let r = 0; r < count && used + line <= height; r++, used += line) {
      rows.push(r === count - 1 ? LAST_ROW_WIDTHS[p % LAST_ROW_WIDTHS.length] : '100%')
    }
    result.push(rows)
    used += line / 2
  }

  return result
})
</script>

<template>
  <div data-testid="page-skeleton" :class="layout.type.text">
    <div
      v-for="(rows, p) in paragraphs"
      :key="p"
      data-testid="page-skeleton__paragraph"
      :class="{ 'mt-[0.5lh]': p > 0 }"
    >
      <div
        v-for="(row_width, r) in rows"
        :key="r"
        data-testid="page-skeleton__row"
        class="relative h-[1lh]"
        :style="{ width: row_width }"
      >
        <span
          class="shimmer absolute -top-[0.1em] left-0 h-[0.5em] w-full rounded-2 bg-skeleton opacity-60"
        />
        <span class="shimmer absolute top-[0.75em] left-0 h-[1em] w-full rounded-2 bg-skeleton" />
      </div>
    </div>
  </div>
</template>
