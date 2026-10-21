<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import type { SentenceWords } from '@/utils/transcript'
import { useBookMeasure } from './composables/book-measure'
import { useReaderType } from './composables/reader-look'

type BookMeasureProps = {
  paragraphs: SentenceWords[]
  sentences?: SentenceWords[]
  width: number
  // The layout's key: what this width is measured under, cached per key.
  layoutKey?: string
  anchorParagraph: number
  paused?: boolean
}

const {
  paragraphs,
  sentences = [],
  width,
  layoutKey,
  anchorParagraph,
  paused = false
} = defineProps<BookMeasureProps>()

const type = useReaderType()

// The sentence translations a paragraph's band may show, stacked in one cell so the
// band reserves the tallest.
function bandTranslations(paragraph: SentenceWords): string[] {
  const last_word = paragraph.words.at(-1)?.index ?? -1
  return sentences
    .filter((s) => s.index >= paragraph.index && (s.words[0]?.index ?? Infinity) <= last_word)
    .map((s) => s.translation)
    .filter((t): t is string => !!t)
}

const measure_host = useTemplateRef<HTMLElement>('measure')
const band_host = useTemplateRef<HTMLElement>('band')

const { words, render_paragraphs, fully_measured, bandHeightOf } = useBookMeasure({
  measure_host,
  band_host,
  paragraphs: () => paragraphs,
  width: () => width,
  layout_key: () => layoutKey,
  anchor_paragraph: () => anchorParagraph,
  paused: () => paused
})

defineExpose({ words, fully_measured, bandHeightOf })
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
      :class="type.text"
      :style="{ width: `${width}px` }"
    >
      <div
        v-for="paragraph in render_paragraphs"
        :key="paragraph.index"
        v-memo="[paragraph.index]"
        :data-paragraph="paragraph.index"
        class="mt-[0.5lh] first:mt-0"
      >
        <ruby
          v-for="word in paragraph.words"
          :key="word.index"
          :data-word-index="word.index"
          :data-paragraph-index="paragraph.index"
          class="[ruby-align:center]"
          ><span class="inline-block leading-none">{{ word.display }}</span
          ><rt v-if="word.reading" class="-translate-y-1 text-ink-muted" :class="type.reading"
            ><span class="inline-block -mx-[0.1em] sm:-mx-[0.2em]">{{ word.reading }}</span></rt
          ></ruby
        >
      </div>
    </div>

    <div
      ref="band"
      data-testid="book-measure__bands"
      class="fixed top-0 left-0 -z-10"
      :style="{ width: `${width}px` }"
    >
      <template v-for="paragraph in render_paragraphs" :key="paragraph.index">
        <div
          v-if="bandTranslations(paragraph).length"
          v-memo="[paragraph.index]"
          :data-band-index="paragraph.index"
          class="grid pt-6 text-lg text-ink-muted leading-[1.5]"
        >
          <div
            v-for="(translation, i) in bandTranslations(paragraph)"
            :key="i"
            class="col-start-1 row-start-1"
          >
            {{ translation }}
          </div>
        </div>
      </template>
    </div>
  </div>
</template>
