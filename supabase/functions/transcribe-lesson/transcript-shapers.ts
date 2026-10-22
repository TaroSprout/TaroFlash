// Pure transcript-shaping helpers for the transcribe phase — no network, DB, or
// storage calls, so they're colocated here rather than mixed into worker.ts's
// phase orchestration.
//
// One Whisper chunk becomes sentence rows in three steps:
//   1. displayWords — align Whisper's bare word tokens to the punctuated segment
//      text, giving each word the exact text to render (`display`);
//   2. joinAtSeam — splice those words onto the words already stored, at the
//      point where the previous chunk's tail and this chunk's head agree;
//   3. splitSentences — cut the merged words into real sentences at terminal
//      punctuation (Whisper segments are acoustic chunks, not sentences).
// Words are the source of truth throughout: a sentence's text, timing, and words
// all derive from the same word list, so they can never disagree.

import type { Segment, Word, SentenceRow } from '../_shared/transcription/transcript.ts'

// A word as Whisper returns it, already shifted onto the lesson timeline.
export type RawWord = { word: string; start: number; end: number }

// One transcribed chunk, timestamps already offset onto the lesson timeline.
export type IncomingChunk = { segments: Segment[]; words: RawWord[] }

// The stored slice of an already-persisted sentence the transcribe phase reads
// back: its timing and text, and its words (the seam's left-hand side).
export type StoredSentence = Pick<SentenceRow, 'start_seconds' | 'end_seconds' | 'text' | 'words'>

// Two chunks' versions of the same word land within this many seconds of each other.
const SEAM_TOLERANCE_S = 0.6

// How far (in normalised characters) a word may sit past the alignment cursor in
// the segment text and still count as that word, not a later homonym.
const MAX_ALIGN_SKIP = 40

// A sentence with no terminal mark is cut at its largest pause once it passes
// either limit.
const CAP_WORDS = 40
const CAP_SECONDS = 30

// A pause after a comma-like mark reads as a better cut than an equal bare pause.
const CLAUSE_PAUSE_BONUS_S = 0.25

// A replay is detected when the stored words already reach this close to the end
// of the incoming chunk — only this chunk (or a later one) could have put them there.
const REPLAY_TOLERANCE_S = 1

// Scripts written without spaces between words (plus CJK punctuation and
// full-width forms). Korean uses spaces, so Hangul is deliberately absent.
const NO_SPACE =
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}　-〿ー！-｠]/u

// Terminal mark, then any closing quotes/brackets, at the end of a word.
const TERMINAL = /([.?!。！？．｡‼⁇⁈⁉])["'”’»）)\]」』】〉》〕]*$/u
const CJK_TERMINAL = /[。！？．｡]/u

// Abbreviations whose period isn't a sentence end.
const ABBREVIATION = /(^|[^\p{L}])(mr|mrs|ms|dr|prof|sr|jr|st|vs|e\.g|i\.e)\.$/iu

// Opening punctuation that belongs to the word after it, not the one before.
const OPENERS = new Set([...'“‘「『（《〈【〔([{¿¡«'])
const STRAIGHT_QUOTES = new Set(['"', "'"])

const CLAUSE_MARK = /[,;:，、；：—–]["'”’»）)\]」』】]*$/u

/**
 * The sentence rows one transcribed chunk writes, ready to upsert by ordinal.
 *
 * Splices the chunk's words onto the stored ones at the seam, then rebuilds every
 * sentence from the one the seam falls in onwards — including the stored tail
 * sentence the previous chunk could only transcribe up to its cut — so a sentence
 * crossing the seam is stored whole, with all its words, at its existing ordinal.
 * `overlapStart` is the chunk's offset: where its audio begins inside the previous
 * chunk's tail.
 *
 * Idempotent: replaying a chunk whose words are already stored writes nothing.
 */
export function sentenceRowsForChunk(
  existing: StoredSentence[],
  incoming: IncomingChunk,
  overlapStart?: number
): SentenceRow[] {
  const fresh = displayWords(incoming.segments, incoming.words)
  if (fresh.length === 0) return []

  const stored = existing.flatMap((s) => s.words.map(withDisplay))
  if (stored.length && stored.at(-1)!.end >= fresh.at(-1)!.end - REPLAY_TOLERANCE_S) return []

  const { words, kept } = joinAtSeam(stored, fresh, overlapStart ?? fresh[0].start)
  const from = rebuildFrom(existing, kept)

  const firstWord = existing.slice(0, from).reduce((n, s) => n + s.words.length, 0)
  const sentences = splitSentences(words.slice(firstWord))

  let prevEnd = from > 0 ? existing[from - 1].end_seconds : undefined
  return sentences.map((sentenceWords, k) => {
    const start = sentenceWords[0].start
    const end = sentenceWords.at(-1)!.end
    const row: SentenceRow = {
      ordinal: from + k,
      start_seconds: start,
      end_seconds: end,
      text: sentenceText(sentenceWords),
      words: sentenceWords,
      paragraph_gap: prevEnd === undefined ? 0 : Math.max(0, start - prevEnd)
    }
    prevEnd = end
    return row
  })
}

// The first stored sentence the seam touches: the one holding the first dropped
// word, or — when every stored word is kept — the last sentence if it was left
// unterminated (provisional: this chunk may finish it), else none (append).
function rebuildFrom(existing: StoredSentence[], kept: number): number {
  let seen = 0
  for (let i = 0; i < existing.length; i++) {
    seen += existing[i].words.length
    if (seen > kept) return i
  }
  const last = existing.at(-1)
  if (last && last.words.length && !endsSentence(withDisplay(last.words.at(-1)!), undefined))
    return existing.length - 1
  return existing.length
}

/**
 * Splice a chunk's words onto the stored words where the two transcriptions of
 * the overlap agree.
 *
 * The join is a word both sides heard — same normalised text, start times within
 * tolerance — preferring one inside a run of agreeing words, then the one nearest
 * the middle of the overlap (where both chunks had the most context). With no
 * agreement it falls back to a time cut at the overlap's midpoint. Stored words
 * before the join are kept; the chunk's words from the join on replace the rest.
 * Times never go backwards across the join. `kept` is the stored-word count kept.
 */
export function joinAtSeam(
  stored: Word[],
  fresh: Word[],
  overlapStart: number
): { words: Word[]; kept: number } {
  if (stored.length === 0) return { words: fresh, kept: 0 }

  const overlapEnd = stored.at(-1)!.end
  const mid = (overlapStart + overlapEnd) / 2
  const anchor = findAnchor(stored, fresh, overlapStart, overlapEnd, mid)

  const kept = anchor ? anchor.i : stored.filter((w) => w.start < mid).length
  let from = anchor ? anchor.j : fresh.findIndex((w) => w.start >= mid)
  if (from === -1) from = fresh.length

  const words = stored.slice(0, kept)
  for (const word of fresh.slice(from)) {
    const prevEnd = words.at(-1)?.end ?? -Infinity
    words.push(
      word.start < prevEnd ? { ...word, start: prevEnd, end: Math.max(word.end, prevEnd) } : word
    )
  }
  return { words, kept }
}

function findAnchor(
  stored: Word[],
  fresh: Word[],
  overlapStart: number,
  overlapEnd: number,
  mid: number
): { i: number; j: number } | null {
  const storedKeys = stored.map((w) => normalise(w.word))
  const freshKeys = fresh.map((w) => normalise(w.word))

  let best: { i: number; j: number; run: number; distance: number } | null = null
  for (let i = stored.length - 1; i >= 0; i--) {
    if (stored[i].end < overlapStart - SEAM_TOLERANCE_S) break
    for (let j = 0; j < fresh.length; j++) {
      if (fresh[j].start > overlapEnd + SEAM_TOLERANCE_S) break
      if (storedKeys[i] !== freshKeys[j]) continue
      if (Math.abs(stored[i].start - fresh[j].start) > SEAM_TOLERANCE_S) continue

      const run = agreeingRun(storedKeys, freshKeys, i, j)
      const distance = Math.abs(stored[i].start - mid)
      const better =
        !best ||
        run > best.run ||
        (run === best.run && distance < best.distance) ||
        (run === best.run && distance === best.distance && i < best.i)
      if (better) best = { i, j, run, distance }
    }
  }
  return best && { i: best.i, j: best.j }
}

// How many neighbouring words (up to 2 each side) agree around a matched pair.
function agreeingRun(a: string[], b: string[], i: number, j: number): number {
  let run = 1
  for (let k = 1; k <= 2 && i + k < a.length && j + k < b.length && a[i + k] === b[j + k]; k++)
    run++
  for (let k = 1; k <= 2 && i - k >= 0 && j - k >= 0 && a[i - k] === b[j - k]; k++) run++
  return run
}

/**
 * Cut words into sentences: after a word ending in a terminal mark (Latin .?!
 * followed by a space, or CJK 。！？ anywhere), taking closing quotes and brackets
 * with it. A run with no terminal mark past CAP_WORDS words or CAP_SECONDS is cut
 * at its largest pause (in its later half), so one never grows unbounded.
 */
export function splitSentences(words: Word[]): Word[][] {
  const sentences: Word[][] = []
  let current: Word[] = []

  words.forEach((word, i) => {
    current.push(word)
    if (endsSentence(word, words[i + 1])) {
      sentences.push(current)
      current = []
      return
    }
    while (overCap(current)) {
      const cut = pauseCut(current)
      sentences.push(current.slice(0, cut))
      current = current.slice(cut)
    }
  })

  if (current.length) sentences.push(current)
  return sentences
}

function endsSentence(word: Word, next: Word | undefined): boolean {
  const core = word.display.trimEnd()
  const mark = core.match(TERMINAL)?.[1]
  if (!mark) return false
  if (CJK_TERMINAL.test(mark)) return true

  // A Latin mark needs a following space (or the end of the words) — "3.5" and
  // "U.S.A" aren't sentence ends — and isn't one when the next word carries on
  // in lowercase ('"Why?" he asked', "e.g. this").
  if (next && core === word.display) return false
  if (mark === '.' && ABBREVIATION.test(core)) return false
  if (next && /^[^\p{L}\p{N}]*\p{Ll}/u.test(next.display)) return false
  return true
}

function overCap(words: Word[]): boolean {
  if (words.length < 2) return false
  return words.length > CAP_WORDS || words.at(-1)!.end - words[0].start > CAP_SECONDS
}

// Where to cut a runaway sentence: before the word with the longest pause ahead
// of it (a clause mark adds a little), searched in the later half so the cut
// never strands a fragment at the front. Ties go to the later pause.
function pauseCut(words: Word[]): number {
  let best = words.length - 1
  let bestPause = -Infinity
  for (let k = Math.max(1, Math.floor(words.length / 2)); k < words.length; k++) {
    const clause = CLAUSE_MARK.test(words[k - 1].display.trimEnd()) ? CLAUSE_PAUSE_BONUS_S : 0
    const pause = words[k].start - words[k - 1].end + clause
    if (pause >= bestPause) {
      bestPause = pause
      best = k
    }
  }
  return best
}

// A sentence's text is exactly its words' displays, less the trailing separator.
function sentenceText(words: Word[]): string {
  return words
    .map((w) => w.display)
    .join('')
    .trimEnd()
}

/**
 * Give each Whisper word its display text by aligning it to the segment text.
 *
 * whisper-1's word tokens carry no punctuation (and, per the API examples, no
 * spacing), while segment text does. Each word is found in the segment text by
 * its normalised letters; its display runs from there to where the next word's
 * display begins, so it takes its trailing punctuation and space, while opening
 * quotes and brackets go to the word they open. Concatenating every display
 * reproduces the text, plus one trailing separator after the last word. Tokens
 * that already carry spacing and punctuation align the same way; with no segment
 * text at all, the tokens themselves become the text. Words with no letters or
 * digits (stray punctuation tokens) are dropped — they aren't spoken.
 */
export function displayWords(segments: Segment[], rawWords: RawWord[]): Word[] {
  const words = rawWords.filter((w) => normalise(w.word) !== '')
  if (words.length === 0) return []

  const segmentText = joinText(segments.map((s) => s.text.trim()))
  const text = /[\p{L}\p{N}]/u.test(segmentText) ? segmentText : tokenText(words)
  const displays = alignDisplays(text, words)

  // The last word gets the separator the next chunk's first word would follow.
  let last = displays.length - 1
  while (last > 0 && displays[last] === '') last--
  if (displays[last] === displays[last].trimEnd())
    displays[last] += separatorAfter(displays[last] || words[last].word)

  return words.map((w, i) => ({ word: w.word, display: displays[i], start: w.start, end: w.end }))
}

function alignDisplays(text: string, words: RawWord[]): string[] {
  const { norm, origin, originEnd } = normalisedStream(text)

  // Where each word sits in the text, or null when it can't be found nearby.
  const spans: ({ s: number; e: number } | null)[] = []
  let cursor = 0
  for (const word of words) {
    const key = normalise(word.word)
    const at = norm.indexOf(key, cursor)
    if (at === -1 || at - cursor > MAX_ALIGN_SKIP) {
      spans.push(null)
      continue
    }
    cursor = at + key.length
    spans.push({ s: origin[at], e: originEnd[cursor - 1] })
  }

  const nextFound = (from: number) => spans.slice(from).find((s) => s !== null)?.s ?? text.length
  const displays: string[] = []
  let pos = 0
  let i = 0

  while (i < words.length) {
    const span = spans[i]
    if (span) {
      const next = spans[i + 1]
      let end: number
      if (i === words.length - 1) end = text.length
      else if (next) end = pullBackOpeners(text, next.s, span.e)
      else end = pullBackOpeners(text, skipNonWord(text, span.e, nextFound(i + 1)), span.e)
      displays.push(text.slice(pos, end))
      pos = end
      i++
      continue
    }

    // A run of words the text spells differently ("twenty" vs "20"): share out
    // whatever text sits between its neighbours rather than duplicating it.
    let j = i
    while (j < words.length && !spans[j]) j++
    const gapEnd = j < words.length ? pullBackOpeners(text, spans[j]!.s, pos) : text.length
    const gap = text.slice(pos, gapEnd)
    displays.push(...shareGap(gap, words.slice(i, j)))
    pos = gapEnd
    i = j
  }

  return displays
}

function shareGap(gap: string, words: RawWord[]): string[] {
  if (!/[\p{L}\p{N}]/u.test(gap)) {
    // Nothing spoken in the text here — fall back to the tokens themselves.
    return words.map((w, k) => (k === 0 ? gap : '') + w.word.trim() + separatorAfter(w.word))
  }
  const pieces = gap.match(/\s*\S+\s*/g) ?? [gap]
  if (pieces.length === words.length) return pieces
  return words.map((_, k) => (k === 0 ? gap : ''))
}

// Step back over opening punctuation before `at` so it opens the next word, never
// past `floor`. A straight quote only counts as opening after a space or opener.
function pullBackOpeners(text: string, at: number, floor: number): number {
  let pos = at
  while (pos > floor) {
    const ch = text[pos - 1]
    if (OPENERS.has(ch)) {
      pos--
      continue
    }
    if (STRAIGHT_QUOTES.has(ch)) {
      const before = text[pos - 2]
      if (before === undefined || /\s/.test(before) || OPENERS.has(before)) {
        pos--
        continue
      }
    }
    break
  }
  return pos
}

// Advance past punctuation and spaces after a word, up to `limit`.
function skipNonWord(text: string, from: number, limit: number): number {
  let pos = from
  while (pos < limit && !/[\p{L}\p{N}]/u.test(text[pos])) pos++
  return pos
}

// The text with only letters/digits kept, lowercased and NFKC-folded, plus each
// normalised code unit's source span in the original text.
function normalisedStream(text: string): { norm: string; origin: number[]; originEnd: number[] } {
  let norm = ''
  const origin: number[] = []
  const originEnd: number[] = []
  for (let i = 0; i < text.length; ) {
    const ch = String.fromCodePoint(text.codePointAt(i)!)
    const folded = normalise(ch)
    for (let k = 0; k < folded.length; k++) {
      origin.push(i)
      originEnd.push(i + ch.length)
    }
    norm += folded
    i += ch.length
  }
  return { norm, origin, originEnd }
}

function normalise(text: string): string {
  return text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\p{M}]/gu, '')
}

// Join segment texts, spacing them unless either side is in a no-space script.
function joinText(parts: string[]): string {
  return parts
    .filter(Boolean)
    .reduce((text, part) => (text ? text + boundary(text, part) + part : part), '')
}

// The transcript text implied by the tokens alone: as-is when they carry their
// own spacing, else joined like segments.
function tokenText(words: RawWord[]): string {
  if (words.some((w, i) => i > 0 && /^\s/.test(w.word)))
    return words
      .map((w) => w.word)
      .join('')
      .trim()
  return joinText(words.map((w) => w.word.trim()))
}

function boundary(before: string, after: string): string {
  const a = [...before].at(-1) ?? ''
  const b = [...after][0] ?? ''
  return NO_SPACE.test(a) || NO_SPACE.test(b) ? '' : ' '
}

function separatorAfter(text: string): string {
  const last = [...text.trimEnd()].at(-1) ?? ''
  return NO_SPACE.test(last) ? '' : ' '
}

// Stored words written before `display` existed render as their token plus a space.
function withDisplay(word: Word): Word {
  if (typeof word.display === 'string') return word
  return { ...word, display: word.word.trim() + separatorAfter(word.word) }
}
