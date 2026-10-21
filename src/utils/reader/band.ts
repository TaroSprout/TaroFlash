import type { SentenceWords } from '@/utils/transcript'

// What a translation band shows. A band translates sentences that start at or after
// the text it hangs under, never text a page back, unless no sentence starts on its
// page; each sentence's measured translation sizes the band of the page it starts on,
// the page rule picks what it shows.

export type PageSpan = { word_start_index: number; word_end_index: number }

function firstWord(sentence: SentenceWords): number | undefined {
  return sentence.words[0]?.index
}

function startsFrom(sentence: SentenceWords, word: number): boolean {
  return (firstWord(sentence) ?? -1) >= word
}

export type BandSentence = { word_index: number; translation: string }

/**
 * The sentences that start in a paragraph and carry a translation, each keyed by
 * its first word — the word a page must hold to reserve that sentence's band.
 */
export function paragraphBandSentences(
  paragraph: SentenceWords,
  sentences: SentenceWords[]
): BandSentence[] {
  const first = firstWord(paragraph)
  const last = paragraph.words.at(-1)?.index ?? -1
  if (first === undefined) return []

  const bands: BandSentence[] = []
  for (const sentence of sentences) {
    const word_index = firstWord(sentence)
    if (word_index === undefined || word_index < first || word_index > last) continue
    if (sentence.translation) bands.push({ word_index, translation: sentence.translation })
  }
  return bands
}

/**
 * The sentence a page's band translates: the playing one (when it is on the page's
 * spread) if it starts on or after the page, otherwise the one the page opens on.
 * A sentence carried over from the page before shows the next one's, if that
 * starts on the page; a page wholly inside a carried-over sentence shows that
 * sentence, so no page is left without a translation.
 */
export function pageBandSentence(
  page: PageSpan,
  playing: SentenceWords | null,
  sentences: SentenceWords[],
  sentence_of_word: ReadonlyMap<number, SentenceWords>
): SentenceWords | null {
  if (playing && startsFrom(playing, page.word_start_index)) return playing

  const opening = sentence_of_word.get(page.word_start_index)
  if (opening && startsFrom(opening, page.word_start_index)) return opening

  const next = opening ? sentences[opening.index + 1] : undefined
  const next_start = next ? (firstWord(next) ?? Infinity) : Infinity
  return next && next_start <= page.word_end_index ? next : (opening ?? null)
}

/** Each word's sentence, by word index. */
export function sentenceOfWordMap(sentences: SentenceWords[]): Map<number, SentenceWords> {
  const map = new Map<number, SentenceWords>()
  for (const sentence of sentences) {
    for (const word of sentence.words) map.set(word.index, sentence)
  }
  return map
}
