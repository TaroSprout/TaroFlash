import type { ComputedRef, MaybeRefOrGetter, ShallowRef } from 'vue'
import type { SentenceWords } from '@/utils/transcript'
import type { MeasuredWord } from '@/utils/reader/pagination'

export type BookMeasureOptions = {
  measure_host: Readonly<ShallowRef<HTMLElement | null>>
  band_host: Readonly<ShallowRef<HTMLElement | null>>
  paragraphs: MaybeRefOrGetter<SentenceWords[]>
  // The sentences the paragraphs fold, whose translations size the bands.
  sentences?: MaybeRefOrGetter<SentenceWords[]>
  // Bumped when the lesson's content changes under the reader (a refetch landed new
  // translations, readings or paragraph scores). Such a change is measured behind
  // the shown book and swapped in once whole, so the page on screen never empties.
  revision?: MaybeRefOrGetter<number>
  width: MaybeRefOrGetter<number>
  // Names everything that changes how a paragraph wraps at this width — the layout's
  // key. A measure is cached per key; without one, per width.
  layout_key?: MaybeRefOrGetter<string | undefined>
  // A position in the shown paragraphs.
  anchor_paragraph: MaybeRefOrGetter<number>
}

export type BookMeasure = {
  words: ComputedRef<MeasuredWord[]>
  // The book the measure describes: what the pages lay out and render.
  paragraphs: ComputedRef<SentenceWords[]>
  sentences: ComputedRef<SentenceWords[]>
  // What the hidden host renders to measure, and the sentences its bands translate.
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
