import type { SentenceWords } from '@/utils/transcript'

// What a translation band shows. A band translates sentences that start at or after
// the text it hangs under, never text a page back, unless no sentence starts on its
// page; the paragraph rule sizes the band, the page rule picks what it shows.

export type PageSpan = { word_start_index: number; word_end_index: number }

function firstWord(sentence: SentenceWords): number | undefined {
  return sentence.words[0]?.index
}

function startsFrom(sentence: SentenceWords, word: number): boolean {
  return (firstWord(sentence) ?? -1) >= word
}

/**
 * The translations a paragraph's band may show — those of every sentence that
 * starts in the paragraph. The band stacks them to reserve the tallest.
 */
export function paragraphBandTranslations(
  paragraph: SentenceWords,
  sentences: SentenceWords[]
): string[] {
  const first = firstWord(paragraph)
  const last = paragraph.words.at(-1)?.index ?? -1
  if (first === undefined) return []

  return sentences
    .filter((s) => startsFrom(s, first) && (firstWord(s) ?? Infinity) <= last)
    .map((s) => s.translation)
    .filter((t): t is string => !!t)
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
