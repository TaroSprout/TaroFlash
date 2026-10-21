<script setup lang="ts">
import ReaderParagraph from './paragraph.vue'
import { injectReaderLayout } from './composables/reader-layout'
import type { PageSlice } from '@/utils/reader/slices'

type ReaderPageProps = {
  slices: PageSlice[]
}

const { slices } = defineProps<ReaderPageProps>()

const layout = injectReaderLayout()
</script>

<template>
  <div
    data-testid="reader-page"
    class="h-full select-none overflow-hidden text-ink"
    :class="layout.type.text"
  >
    <reader-paragraph
      v-for="(slice, i) in slices"
      :key="`${slice.paragraph_index}-${slice.words[0]?.index}`"
      :class="{ 'mt-[0.5lh]': i > 0 }"
      :words="slice.words"
      :paragraph-index="slice.paragraph_index"
    />
  </div>
</template>
