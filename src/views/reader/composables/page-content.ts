import { computed, type ComputedRef } from 'vue'
import { pageBandSentence, sentenceOfWordMap } from '@/utils/reader/band'
import { pageSlices } from '@/utils/reader/slices'
import type { SentenceWords } from '@/utils/transcript'
import type { ReaderPage } from './pagination'

type ReaderPageContentOptions = {
  pages: ComputedRef<ReaderPage[]>
  pageFootprints: ComputedRef<number[]>
  paragraphs: ComputedRef<SentenceWords[]>
  sentences: ComputedRef<SentenceWords[]>
  active_word: () => number
}

export function useReaderPageContent({
  pages,
  pageFootprints,
  paragraphs,
  sentences,
  active_word
}: ReaderPageContentOptions) {
  const sentence_of_word = computed(() => sentenceOfWordMap(sentences.value))

  function sentenceOfPage(page_index: number): SentenceWords | null {
    const word = active_word()
    const playing = sentence_of_word.value.get(word) ?? null

    return pageBandSentence(
      pages.value[page_index],
      playing,
      sentences.value,
      sentence_of_word.value
    )
  }

  function bandOfPage(page_index: number) {
    const footprint = pageFootprints.value[page_index] ?? 0
    const page = pages.value[page_index]

    if (!page || page.empty || footprint <= 0) return null

    return { height: footprint, translation: sentenceOfPage(page_index)?.translation ?? null }
  }

  function slicesForPage(page_index: number) {
    const page = pages.value[page_index]

    if (!page || page.empty) return []

    return pageSlices(paragraphs.value, page.word_start_index, page.word_end_index)
  }

  return { bandOfPage, slicesForPage }
}
