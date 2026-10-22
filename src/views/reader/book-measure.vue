<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import type { SentenceWords } from '@/utils/transcript'
import { paragraphBandSentences } from '@/utils/reader/band'
import { useBookMeasure } from './composables/book-measure'
// Measures with the page's own paragraph, so the measure wraps exactly as the page does.
import ReaderParagraph from './paragraph.vue'
import { injectReaderLayout } from './composables/reader-layout'

type BookMeasureProps = {
  paragraphs: SentenceWords[]
  sentences?: SentenceWords[]
  // Bumped when the lesson's content changes under the reader; see useBookMeasure.
  revision?: number
  width: number
  // The layout's key: what this width is measured under, cached per key.
  layoutKey?: string
  anchorParagraph: number
}

const {
  paragraphs,
  sentences = [],
  revision = 0,
  width,
  layoutKey,
  anchorParagraph
} = defineProps<BookMeasureProps>()

const layout = injectReaderLayout()

// The translated sentences starting in a paragraph, each measured on its own as the
// band of the page it starts on.
function bandSentences(paragraph: SentenceWords) {
  return paragraphBandSentences(paragraph, render_sentences.value)
}

const measure_host = useTemplateRef<HTMLElement>('measure')
const band_host = useTemplateRef<HTMLElement>('band')

const book_measure = useBookMeasure({
  measure_host,
  band_host,
  paragraphs: () => paragraphs,
  sentences: () => sentences,
  revision: () => revision,
  width: () => width,
  layout_key: () => layoutKey,
  anchor_paragraph: () => anchorParagraph
})

const { render_paragraphs, render_sentences } = book_measure

// The book as measured: a refreshed lesson shows only once it has measured whole,
// so the pages render these, not the props.
defineExpose({
  words: book_measure.words,
  paragraphs: book_measure.paragraphs,
  sentences: book_measure.sentences,
  fully_measured: book_measure.fully_measured,
  bandHeightAt: book_measure.bandHeightAt
})
</script>

<template>
  <div
    aria-hidden="true"
    data-perf-ignore
    data-testid="book-measure"
    class="pointer-events-none invisible select-none"
  >
    <div
      ref="measure"
      data-testid="book-measure__words"
      class="fixed top-0 left-0 -z-10 text-ink"
      :class="layout.type.text"
      :style="{ width: `${width}px` }"
    >
      <reader-paragraph
        v-for="(paragraph, i) in render_paragraphs"
        :key="paragraph.index"
        v-memo="[paragraph, i > 0]"
        :class="{ 'mt-[0.5lh]': i > 0 }"
        :words="paragraph.words"
        :paragraph-index="paragraph.index"
      />
    </div>

    <div
      ref="band"
      data-testid="book-measure__bands"
      class="fixed top-0 left-0 -z-10"
      :style="{ width: `${width}px` }"
    >
      <div
        v-for="paragraph in render_paragraphs"
        :key="paragraph.index"
        v-memo="[paragraph, render_sentences]"
        :data-band-paragraph="paragraph.index"
      >
        <div
          v-for="band in bandSentences(paragraph)"
          :key="band.word_index"
          :data-band-word="band.word_index"
          class="pt-6 text-lg text-ink-muted leading-[1.5]"
        >
          {{ band.translation }}
        </div>
      </div>
    </div>
  </div>
</template>
