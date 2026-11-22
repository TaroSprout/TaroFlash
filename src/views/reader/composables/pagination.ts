import { computed, toValue, type ComputedRef, type MaybeRefOrGetter } from 'vue'
import {
  type MeasuredWord,
  type PageRange,
  foldAnchored,
  pageIndexOfWord as pageIndexIn
} from '@/utils/reader/pagination'
import { spreadKeys, spreadOfPage } from '@/utils/reader/spread'

export type PaginationOptions = {
  words: MaybeRefOrGetter<MeasuredWord[]>
  anchor_word: MaybeRefOrGetter<number>
  bandHeightAt: (word_index: number) => number
  split_mode: MaybeRefOrGetter<boolean>
  two_page: MaybeRefOrGetter<boolean>
  reduced_height: MaybeRefOrGetter<number>
  full_height: MaybeRefOrGetter<number>
  band_max: MaybeRefOrGetter<number>
}

export type ReaderPage = {
  index: number
  word_start_index: number
  word_end_index: number
  footprint: number
  empty: boolean
}

export type Pagination = {
  pages: ComputedRef<ReaderPage[]>
  page_count: ComputedRef<number>
  pageFootprints: ComputedRef<number[]>
  // The first word of each spread: a key that holds as earlier pages lay out.
  spread_keys: ComputedRef<number[]>
  pageIndexOfWord: (word_index: number) => number
  // The key of the spread holding a word, undefined when no laid-out page holds it.
  spreadKeyOf: (word_index: number) => number | undefined
}

export function usePagination(options: PaginationOptions): Pagination {
  const {
    words,
    anchor_word,
    bandHeightAt,
    split_mode,
    two_page,
    reduced_height,
    full_height,
    band_max
  } = options

  const table = computed(() => {
    const measured = toValue(words)

    if (measured.length === 0 || toValue(full_height) <= 0) {
      return { pages: [], footprints: [], word_page: new Map<number, number>(), anchor_page: 0 }
    }

    return foldAnchored({
      words: measured,
      anchor_word: toValue(anchor_word),
      split_mode: toValue(split_mode),
      two_page: toValue(two_page),
      reduced_height: toValue(reduced_height),
      full_height: toValue(full_height),
      bandHeightAt,
      band_max: toValue(band_max)
    })
  })

  const pages = computed<ReaderPage[]>(() => {
    const measured = toValue(words)

    return table.value.pages.map((range, index) => ({
      index,
      word_start_index: range.empty ? 0 : measured[range.start].index,
      word_end_index: lastWordOf(range, measured),
      footprint: range.footprint,
      empty: range.empty
    }))
  })

  const page_count = computed(() => pages.value.length)
  const pageFootprints = computed(() => table.value.footprints)

  const spread_keys = computed(() => spreadKeys(pages.value, toValue(two_page)))

  function pageIndexOfWord(word_index: number): number {
    return pageIndexIn(table.value.word_page, word_index)
  }

  function spreadKeyOf(word_index: number): number | undefined {
    const page_index = pageIndexOfWord(word_index)

    if (page_index < 0) return undefined

    return spread_keys.value[spreadOfPage(page_index, toValue(two_page))]
  }

  return {
    pages,
    page_count,
    pageFootprints,
    spread_keys,
    pageIndexOfWord,
    spreadKeyOf
  }
}

function lastWordOf(range: PageRange, measured: MeasuredWord[]): number {
  if (range.empty) return -1
  if (range.end <= range.start) return measured[range.start].index - 1

  return measured[range.end - 1].index
}
