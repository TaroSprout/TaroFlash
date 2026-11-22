import { computed, toValue, type MaybeRefOrGetter, type Ref } from 'vue'
import { spreadOfPage } from '@/utils/reader/spread'
import type { MeasuredWord } from '@/utils/reader/pagination'
import type { SentenceWords } from '@/utils/transcript'
import { useReaderPageContent } from './page-content'
import { usePagination, type Pagination, type ReaderPage } from './pagination'
import { useReaderLocator } from './reader-locator'

export type MeasuredBook = {
  words: MeasuredWord[]
  paragraphs: SentenceWords[]
  sentences: SentenceWords[]
  bandHeightAt: (word_index: number) => number
}

export type ReaderBookOptions = {
  measured: () => MeasuredBook | null | undefined
  paragraphs: MaybeRefOrGetter<SentenceWords[]>
  sentences: MaybeRefOrGetter<SentenceWords[]>
  active_word: () => number
  turn_destination: () => number | undefined
  two_page: () => boolean
  reduced_height: () => number
  full_height: () => number
  band_max: () => number
}

type SpreadLaidOutOptions = {
  pagination: Pagination
  locator: Readonly<Ref<number>>
  fold_anchor: Readonly<Ref<number>>
  two_page: () => boolean
  fully_paged: () => boolean
}

export function useReaderBook(options: ReaderBookOptions) {
  const { measured, two_page } = options

  const { locator, fold_anchor, moveTo } = useReaderLocator({
    spreadKeyOf: (word) => spreadKeyOf(word)
  })

  const pagination = usePagination({
    words: () => measured()?.words ?? [],
    anchor_word: () => fold_anchor.value,
    bandHeightAt,
    split_mode: true,
    two_page,
    reduced_height: options.reduced_height,
    full_height: options.full_height,
    band_max: options.band_max
  })
  const { pages, page_count, pageFootprints, spread_keys, spreadKeyOf } = pagination

  const paragraphs = computed(() => measured()?.paragraphs ?? toValue(options.paragraphs))
  const sentences = computed(() => measured()?.sentences ?? toValue(options.sentences))

  const anchor_paragraph = computed(() => {
    const word = locator.value
    const position = paragraphs.value.findIndex((p) => p.words.some((w) => w.index === word))

    return position < 0 ? 0 : position
  })

  const book_last_word = computed(() => paragraphs.value.at(-1)?.words.at(-1)?.index ?? -1)

  const laid_out = useSpreadLaidOut({
    pagination,
    locator,
    fold_anchor,
    two_page,
    fully_paged: () => (measured()?.words ?? []).at(-1)?.index === book_last_word.value
  })

  const { pinned_band, slicesForPage } = useReaderPageContent({
    pages,
    pageFootprints,
    paragraphs,
    sentences,
    active_word: options.active_word,
    spread_keys,
    two_page,
    pinned_spread_key: () => options.turn_destination() ?? locator.value,
    bandHeightAt
  })

  function bandHeightAt(word_index: number) {
    return measured()?.bandHeightAt(word_index) ?? 0
  }

  return {
    locator,
    moveTo,
    paragraphs,
    anchor_paragraph,
    page_count,
    pageFootprints,
    spread_keys,
    spreadKeyOf,
    laid_out,
    pinned_band,
    slicesForPage
  }
}

function useSpreadLaidOut(options: SpreadLaidOutOptions) {
  const { pagination, locator, fold_anchor, two_page, fully_paged } = options

  return computed(() => {
    const word = locator.value
    const anchor = fold_anchor.value
    const pages = pagination.pages.value

    if (!isLaidOut(pages, word) || !isLaidOut(pages, anchor)) return false

    const page = pagination.pageIndexOfWord(word)
    const spread_end = two_page() ? spreadOfPage(page, true) * 2 + 1 : page

    if (spread_end < pagination.page_count.value - 1) return true

    return fully_paged()
  })
}

function isLaidOut(pages: ReaderPage[], word: number) {
  return pages.some(
    (page) => !page.empty && word >= page.word_start_index && word <= page.word_end_index
  )
}
