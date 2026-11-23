import { computed, type ComputedRef } from 'vue'
import { pageBandSentence, sentenceOfWordMap } from '@/utils/reader/band'
import { pageSlices } from '@/utils/reader/slices'
import { spreadIndexOf } from '@/utils/reader/spread'
import type { SentenceWords } from '@/utils/transcript'
import type { ReaderPage } from './pagination'

export type PageBand = { height: number; translation: string | null; capped: boolean }

type ReaderPageContentOptions = {
  pages: ComputedRef<ReaderPage[]>
  pageFootprints: ComputedRef<number[]>
  paragraphs: ComputedRef<SentenceWords[]>
  sentences: ComputedRef<SentenceWords[]>
  active_word: () => number
  spread_keys: ComputedRef<number[]>
  two_page: () => boolean
  pinned_spread_key: () => number
  bandHeightAt: (word_index: number) => number
}

export function useReaderPageContent({
  pages,
  pageFootprints,
  paragraphs,
  sentences,
  active_word,
  spread_keys,
  two_page,
  pinned_spread_key,
  bandHeightAt
}: ReaderPageContentOptions) {
  const sentence_of_word = computed(() => sentenceOfWordMap(sentences.value))
  const band_page = computed(() => {
    const key = pinned_spread_key()
    const found = spreadIndexOf(spread_keys.value, key)
    const spread = Math.max(found, 0)

    return two_page() ? spread * 2 : spread
  })
  const pinned_band = computed(() => bandOfPage(band_page.value))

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

  function bandOfPage(page_index: number): PageBand {
    const page = pages.value[page_index]

    if (!page || page.empty) return { height: 0, translation: null, capped: false }

    const height = Math.max(pageFootprints.value[page_index] ?? 0, 0)
    const sentence = sentenceOfPage(page_index)
    const translation = sentence?.translation ?? null

    return { height, translation, capped: translation !== null && shownHeight(sentence) > height }
  }

  function shownHeight(sentence: SentenceWords | null): number {
    const word = sentence?.words[0]

    if (!word) return 0

    return bandHeightAt(word.index)
  }

  function slicesForPage(page_index: number) {
    const page = pages.value[page_index]

    if (!page || page.empty) return []

    return pageSlices(paragraphs.value, page.word_start_index, page.word_end_index)
  }

  return { pinned_band, slicesForPage }
}
