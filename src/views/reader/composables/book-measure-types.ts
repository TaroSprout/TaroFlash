import type { ComputedRef, MaybeRefOrGetter, ShallowRef } from 'vue'
import type { SentenceWords } from '@/utils/transcript'
import type { MeasuredWord } from '@/utils/reader/pagination'

export type BookMeasureOptions = {
  measure_host: Readonly<ShallowRef<HTMLElement | null>>
  band_host: Readonly<ShallowRef<HTMLElement | null>>
  paragraphs: MaybeRefOrGetter<SentenceWords[]>
  sentences?: MaybeRefOrGetter<SentenceWords[]>
  revision?: MaybeRefOrGetter<number>
  width: MaybeRefOrGetter<number>
  layout_key?: MaybeRefOrGetter<string | undefined>
  anchor_paragraph: MaybeRefOrGetter<number>
}

export type BookMeasure = {
  words: ComputedRef<MeasuredWord[]>
  paragraphs: ComputedRef<SentenceWords[]>
  sentences: ComputedRef<SentenceWords[]>
  render_paragraphs: ComputedRef<SentenceWords[]>
  render_sentences: ComputedRef<SentenceWords[]>
  fully_measured: ComputedRef<boolean>
  bandHeightAt: (word_index: number) => number
}

export type Book = {
  paragraphs: SentenceWords[]
  sentences: SentenceWords[]
  revision: number
}
