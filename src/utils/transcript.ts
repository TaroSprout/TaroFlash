export type DisplayWord = {
  display: string
  start: number
  index: number
  // Phonetic reading rendered above the word (furigana, pinyin, …), when present.
  reading?: string
}

export type SentenceWords = {
  index: number
  sentence: string
  // English (or target-language) translation of the sentence, shown
  // interlinearly under it; absent until the lesson has been translated.
  translation?: string
  start: number
  end: number
  // Silent seconds before this sentence, carried from its stored row; absent on
  // a lesson that predates the column, where the timing gap stands in for it.
  paragraph_gap?: number
  // How strongly a paragraph break belongs before this sentence, 0–1, scored by
  // meaning; null where the paragraphing pass couldn't score it.
  break_strength?: number | null
  words: DisplayWord[]
}

/** How finely the reader breaks the transcript into paragraphs. */
export type ParagraphDensity = 'long' | 'medium' | 'short'

// Target average paragraph length, in sentences, per density. The grouper picks
// how many breaks to make from this, not a raw break-strength cutoff, so a
// paragraph's size stays predictable even though break_strength isn't uniformly
// distributed. Medium approximates the pre-refactor silence-gap feel; Long runs
// a sentence or two longer, Short a sentence or two shorter (floored at 1, i.e.
// near sentence-by-sentence). Tune these freely — they're the only knob.
export const PARAGRAPH_DENSITY_TARGET_LENGTHS: Record<ParagraphDensity, number> = {
  long: 4,
  medium: 2,
  short: 1
}

// Leading/trailing whitespace + punctuation. \p{P} spans Latin and CJK marks
// alike, so this strips a trailing 。 or ? the same way. Anchored to both ends
// only, so punctuation *inside* a term (don't, well-being) is left untouched.
const SURROUNDING_PUNCTUATION = /^[\p{P}\s]+|[\p{P}\s]+$/gu

/**
 * Reduce a tapped or selected token to the bare term for the translator —
 * "world" from "world.", "你好" from "你好，". Returns '' when the token is
 * nothing but punctuation, so callers can skip opening the popover.
 *
 * @example
 * cleanTerm('world.') // 'world'
 */
export function cleanTerm(text: string): string {
  return text.replace(SURROUNDING_PUNCTUATION, '')
}

/**
 * Group word tokens under the sentence (segment) that contains them, with each
 * word's display text reconstructed — original spacing and punctuation intact —
 * from the full transcript `text`. Partitioning the whole text (rather than each
 * trimmed segment in isolation) preserves the spacing *between* sentences too,
 * so it renders correctly in any language, including space-less scripts like
 * Japanese where sentences butt straight up against each other. Each word keeps
 * its global `index` (position in the flat `words` array) so the synced active
 * word can be matched.
 *
 * `text` defaults to the segments joined by spaces; pass the real
 * `transcript.text` so inter-sentence spacing matches the source exactly.
 *
 * @example
 * const groups = groupWordsBySentence(t.segments, t.words ?? [], t.text)
 */
export function groupWordsBySentence(
  segments: TranscriptSegment[],
  words: TranscriptWord[],
  text = segments.map((s) => s.text).join(' ')
): SentenceWords[] {
  const displayed = displayWords(text, words)
  const by_segment = segments.map((): DisplayWord[] => [])
  for (const word of displayed) by_segment[segmentOf(segments, word.start)]?.push(word)

  return segments.map((segment, i) => ({
    index: i,
    sentence: segment.text,
    translation: segment.translation,
    start: segment.start,
    end: segment.end,
    paragraph_gap: segment.paragraph_gap,
    break_strength: segment.break_strength,
    words: by_segment[i]
  }))
}

/**
 * Split sentences into paragraphs sized to a target average length, so the
 * transcript reads as prose instead of one undivided block and a given density
 * yields a predictable paragraph size regardless of how break_strength happens
 * to be distributed in this lesson.
 *
 * The target length sets how many breaks to make; those breaks land at the
 * highest-scored sentence starts, so the strongest semantic shifts win. A
 * sentence with no scored break (`break_strength` null/absent) is never chosen
 * as a break point. `force_break_starts` holds sentence start times that always
 * begin a paragraph regardless of score and count toward the break budget, so a
 * chapter heading still lands on its own paragraph.
 *
 * @param target_avg_length - target sentences per paragraph; see PARAGRAPH_DENSITY_TARGET_LENGTHS.
 */
export function groupSentencesIntoParagraphs(
  sentences: SentenceWords[],
  target_avg_length: number,
  force_break_starts: ReadonlySet<number> = new Set()
): SentenceWords[][] {
  if (!sentences.length) return []

  const break_indices = chooseBreakIndices(sentences, target_avg_length, force_break_starts)

  const paragraphs: SentenceWords[][] = []
  sentences.forEach((sentence, i) => {
    if (i === 0 || break_indices.has(i)) paragraphs.push([])
    paragraphs[paragraphs.length - 1].push(sentence)
  })

  return paragraphs
}

/**
 * Pick the sentence indices that start a new paragraph: the forced chapter
 * starts first, then the strongest remaining scored breaks up to the budget the
 * target length implies. The first sentence is excluded — it always opens
 * paragraph 1 — so every returned index is an interior break.
 */
function chooseBreakIndices(
  sentences: SentenceWords[],
  target_avg_length: number,
  force_break_starts: ReadonlySet<number>
): Set<number> {
  const target_count = Math.max(1, Math.round(sentences.length / target_avg_length))

  const breaks = new Set<number>()
  sentences.forEach((sentence, i) => {
    if (i > 0 && force_break_starts.has(sentence.start)) breaks.add(i)
  })

  const remaining = target_count - 1 - breaks.size
  if (remaining <= 0) return breaks

  const ranked = sentences
    .map((sentence, i) => ({ i, strength: sentence.break_strength }))
    .filter(
      (c): c is { i: number; strength: number } => c.i > 0 && !breaks.has(c.i) && c.strength != null
    )
    .sort((a, b) => b.strength - a.strength || a.i - b.i)

  ranked.slice(0, remaining).forEach(({ i }) => breaks.add(i))

  return breaks
}

/**
 * Fold a group of sentences into one paragraph the reader renders as a single
 * block: the source words flow on as continuous prose, and the sentence
 * translations join into one combined gloss. Keeps the first sentence's index so
 * the paragraph stays a stable, unique row identity across regrouping.
 */
export function mergeSentencesToParagraph(group: SentenceWords[]): SentenceWords {
  const first = group[0]
  const last = group[group.length - 1]

  const translations = group.map((s) => s.translation).filter((t): t is string => !!t)

  return {
    index: first.index,
    sentence: group.map((s) => s.sentence).join(' '),
    translation: translations.length ? translations.join(' ') : undefined,
    start: first.start,
    end: last.end,
    words: group.flatMap((s) => s.words)
  }
}

/**
 * When the selected term appears more than once in the sentence, wrap the
 * selected occurrence in [...] so the translator knows exactly which one
 * was chosen. Returns the sentence unchanged when the term is unambiguous.
 *
 * Walks the words that precede the selection to advance a cursor to the
 * right position, then marks the nearest occurrence at or after the cursor.
 */
export function markTermInSentence(
  sentence: string,
  words: DisplayWord[],
  word_index: number,
  term: string
): string {
  if (sentence.split(term).length - 1 <= 1) return sentence

  let cursor = 0
  for (const word of words) {
    if (word.index >= word_index) break
    const token = word.display.trim()
    if (!token) continue
    const pos = sentence.indexOf(token, cursor)
    if (pos !== -1) cursor = pos + token.length
  }

  const hit = sentence.indexOf(term, cursor)
  if (hit === -1) return sentence
  return sentence.slice(0, hit) + '[' + term + ']' + sentence.slice(hit + term.length)
}

/**
 * A word belongs to segment `i` when its start falls inside the
 * segment's time span. The first segment also claims any words that start
 * before it; the last segment claims any that start after it. The worker
 * (assignWordsToSegments in supabase/functions/transcribe-lesson/transcript-shapers.ts)
 * applies this same rule independently — change a boundary here and change it
 * there too, or the two disagree on which segment a word belongs to.
 */
function segmentOf(segments: TranscriptSegment[], start: number): number {
  // The last segment starting at or before `start`, found by binary search over
  // the segments' ascending starts; 0 when it starts before them all.
  let lo = 0
  let hi = segments.length - 1
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (segments[mid].start <= start) lo = mid
    else hi = mid - 1
  }
  return lo
}

/**
 * Reconstruct each word's display text by partitioning the transcript into
 * contiguous slices between consecutive word positions. Every character —
 * leading text, inter-word and inter-sentence spaces, and trailing punctuation —
 * lands in exactly one slice, so the spans together reproduce the text verbatim
 * in any language. A token that can't be located (a rare normalization mismatch
 * between Whisper's word and the text) falls back to itself.
 */
function displayWords(text: string, words: TranscriptWord[]): DisplayWord[] {
  const bounds = wordBoundaries(text, words)

  return words.map((word, i) => ({
    display: text.slice(bounds[i], bounds[i + 1]) || word.word.trim(),
    start: word.start,
    index: i,
    reading: word.reading
  }))
}

/**
 * Find where each word starts in the text, returning slice boundaries: the first
 * word claims any leading text (boundary forced to 0) and the last claims the
 * trailing tail (boundary at text length), so the slices tile the whole text.
 */
function wordBoundaries(text: string, words: TranscriptWord[]): number[] {
  const bounds: number[] = []
  let cursor = 0

  words.forEach((word) => {
    const token = word.word.trim()
    const found = text.indexOf(token, cursor)
    bounds.push(found === -1 ? cursor : found)
    if (found !== -1) cursor = found + token.length
  })

  bounds.push(text.length)
  if (bounds.length > 1) bounds[0] = 0
  return bounds
}
