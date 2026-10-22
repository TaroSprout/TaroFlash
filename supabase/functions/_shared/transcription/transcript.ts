// The lesson transcript's shape as the worker's phases build it up: transcribe
// turns each audio chunk into sentence rows, chaptering stamps chapter titles,
// translate fills translations, transliterate fills word readings. Every phase
// file imports these instead of declaring its own copy.

// One Whisper segment, already shifted onto the lesson timeline. Segments are
// acoustic chunks, not sentences — they only supply punctuated text to align the
// words against.
export type Segment = { start: number; end: number; text: string }

/**
 * One timed word as stored on a sentence row.
 *
 * `word` is Whisper's token as recognised (no guaranteed spacing or punctuation).
 * `display` is the exact text to render for it: the word with its punctuation and
 * the whitespace that follows it. Concatenating a sentence's displays gives the
 * sentence text plus one trailing separator — a space for spaced scripts, nothing
 * for CJK.
 */
export type Word = { word: string; display: string; start: number; end: number; reading?: string }

export type Chapter = { title: string; start: number }

/**
 * One persisted transcript sentence — the relational replacement for the blob.
 *
 * Each phase owns a disjoint set of these columns: transcribe seeds ordinal /
 * timing / text / words / paragraph_gap; chaptering stamps chapter_title on the
 * sentence a chapter opens on; translating fills translation; transliterating
 * fills readings (one entry per word, index-aligned to `words`).
 */
export type SentenceRow = {
  ordinal: number
  start_seconds: number
  end_seconds: number
  text: string
  words: Word[]
  paragraph_gap: number
}
