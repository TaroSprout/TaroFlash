// Tests for the pure transcript-shaping helpers — no network, DB, or storage
// calls, so these run directly against plain data.

import { assert, assertEquals } from '@std/assert'
import {
  displayWords,
  joinAtSeam,
  type RawWord,
  sentenceRowsForChunk,
  splitSentences,
  type StoredSentence
} from './transcript-shapers.ts'
import type { SentenceRow, Word } from '../_shared/transcription/transcript.ts'

// Bare whisper-1-style tokens for a run of text, one word per `step` seconds from `t0`.
function tokens(text: string, t0: number, step = 0.4): RawWord[] {
  return text
    .split(/\s+/)
    .filter(Boolean)
    .map((w, i) => ({
      word: w.replace(/[^\p{L}\p{N}']/gu, ''),
      start: t0 + i * step,
      end: t0 + i * step + step * 0.8
    }))
}

// A chunk whose single segment carries the punctuated text and whose words are bare.
function chunk(text: string, t0: number, step = 0.4) {
  const words = tokens(text, t0, step)
  return { segments: [{ start: t0, end: words.at(-1)!.end, text }], words }
}

// The stored form of rows, as the next chunk reads them back.
const stored = (rows: SentenceRow[]): StoredSentence[] =>
  rows.map(({ start_seconds, end_seconds, text, words }) => ({
    start_seconds,
    end_seconds,
    text,
    words
  }))

// Upsert rows by ordinal, as upsert_lesson_sentences does.
function upsert(table: SentenceRow[], rows: SentenceRow[]): SentenceRow[] {
  const next = [...table]
  for (const row of rows) next[row.ordinal] = row
  return next
}

const displays = (words: Word[]) => words.map((w) => w.display).join('')

function assertDisplaysMatchText(rows: SentenceRow[], separator = ' ') {
  for (const row of rows) assertEquals(displays(row.words), row.text + separator)
}

// ---------------------------------------------------------------------------
// displayWords — punctuation and spacing recovery

Deno.test('displayWords: recovers punctuation and spacing from segment text for bare tokens', () => {
  const words = displayWords(
    [{ start: 0, end: 3, text: 'Hello, world. How are you?' }],
    tokens('Hello world How are you', 0)
  )
  assertEquals(
    words.map((w) => w.display),
    ['Hello, ', 'world. ', 'How ', 'are ', 'you? ']
  )
  assertEquals(words[0].word, 'Hello')
})

Deno.test('displayWords: handles tokens that already carry spacing and punctuation', () => {
  const raw: RawWord[] = [
    { word: ' Hello,', start: 0, end: 0.5 },
    { word: ' world.', start: 0.5, end: 1 }
  ]
  const words = displayWords([{ start: 0, end: 1, text: 'Hello, world.' }], raw)
  assertEquals(
    words.map((w) => w.display),
    ['Hello, ', 'world. ']
  )
  // With no segment text the tokens themselves become the text.
  assertEquals(
    displayWords([], raw).map((w) => w.display),
    ['Hello, ', 'world. ']
  )
})

Deno.test('displayWords: opening quotes go to the word they open', () => {
  const words = displayWords(
    [{ start: 0, end: 2, text: 'He said "stop" now.' }],
    tokens('He said stop now', 0)
  )
  assertEquals(
    words.map((w) => w.display),
    ['He ', 'said ', '"stop" ', 'now. ']
  )
})

Deno.test('displayWords: joins segments with a space and spells unmatched words from the text', () => {
  const words = displayWords(
    [
      { start: 0, end: 1, text: 'I am' },
      { start: 1, end: 2, text: '25 today.' }
    ],
    [
      { word: 'I', start: 0, end: 0.3 },
      { word: 'am', start: 0.3, end: 0.6 },
      { word: 'twenty-five', start: 1, end: 1.4 },
      { word: 'today', start: 1.4, end: 2 }
    ]
  )
  assertEquals(
    words.map((w) => w.display),
    ['I ', 'am ', '25 ', 'today. ']
  )
})

Deno.test('displayWords: CJK displays carry their punctuation and no spaces', () => {
  const raw: RawWord[] = [
    { word: '你好', start: 0, end: 0.5 },
    { word: '世界', start: 0.5, end: 1 },
    { word: '再见', start: 1.2, end: 1.6 }
  ]
  const words = displayWords(
    [
      { start: 0, end: 1, text: '你好，世界。' },
      { start: 1.2, end: 1.6, text: '再见！' }
    ],
    raw
  )
  assertEquals(
    words.map((w) => w.display),
    ['你好，', '世界。', '再见！']
  )
})

Deno.test('displayWords: drops punctuation-only tokens', () => {
  const words = displayWords(
    [{ start: 0, end: 1, text: 'Yes - no.' }],
    [
      { word: 'Yes', start: 0, end: 0.3 },
      { word: '-', start: 0.3, end: 0.4 },
      { word: 'no', start: 0.4, end: 1 }
    ]
  )
  assertEquals(
    words.map((w) => w.word),
    ['Yes', 'no']
  )
  assertEquals(displays(words), 'Yes - no. ')
})

// ---------------------------------------------------------------------------
// splitSentences

Deno.test('splitSentences: splits at terminal punctuation, not at segment edges', () => {
  const rows = sentenceRowsForChunk([], {
    segments: [
      { start: 0, end: 1.5, text: 'The cat sat on' },
      { start: 1.5, end: 3, text: 'the mat. Then it slept!' }
    ],
    words: tokens('The cat sat on the mat Then it slept', 0, 0.3)
  })
  assertEquals(
    rows.map((r) => r.text),
    ['The cat sat on the mat.', 'Then it slept!']
  )
  assertDisplaysMatchText(rows)
})

Deno.test('splitSentences: keeps closing quotes with the sentence and ignores abbreviations, decimals, lowercase carry-on', () => {
  const rows = sentenceRowsForChunk(
    [],
    chunk('"Is it 3.5?" he asked. Mr. Smith said "Yes." Done.', 0)
  )
  assertEquals(
    rows.map((r) => r.text),
    ['"Is it 3.5?" he asked.', 'Mr. Smith said "Yes."', 'Done.']
  )
  assertDisplaysMatchText(rows)
})

Deno.test('splitSentences: CJK splits on 。！？ and displays concatenate with no separator', () => {
  const raw: RawWord[] = ['我', '喜欢', '猫', '你', '呢'].map((word, i) => ({
    word,
    start: i * 0.3,
    end: i * 0.3 + 0.25
  }))
  const rows = sentenceRowsForChunk([], {
    segments: [{ start: 0, end: 1.5, text: '我喜欢猫。你呢？' }],
    words: raw
  })
  assertEquals(
    rows.map((r) => r.text),
    ['我喜欢猫。', '你呢？']
  )
  assertDisplaysMatchText(rows, '')
})

Deno.test('splitSentences: caps a runaway sentence at its largest pause', () => {
  // 60 unpunctuated words at an even pace, with one long pause before word 35.
  const words: Word[] = Array.from({ length: 60 }, (_, i) => {
    const start = i * 0.3 + (i >= 35 ? 2 : 0)
    return { word: `w${i}`, display: `w${i} `, start, end: start + 0.25 }
  })
  const sentences = splitSentences(words)
  assert(sentences.every((s) => s.length <= 40))
  assertEquals(sentences[0].length, 35)
  assertEquals(sentences.flat(), words)
})

Deno.test('splitSentences: caps a slow sentence by duration', () => {
  const words: Word[] = Array.from({ length: 12 }, (_, i) => ({
    word: `w${i}`,
    display: `w${i} `,
    start: i * 4,
    end: i * 4 + 1
  }))
  const sentences = splitSentences(words)
  assert(sentences.length > 1)
  for (const s of sentences) assert(s.at(-1)!.end - s[0].start <= 30)
})

// ---------------------------------------------------------------------------
// The seam

Deno.test('seam: a sentence crossing the cut is stored whole, with its words, and no orphan tail', () => {
  // Chunk 0 covers [0, 9]: its last sentence is cut off mid-way at the window edge.
  const first = sentenceRowsForChunk(
    [],
    chunk('One two three. Four five six seven', 6, 0.5) // words at 6.0 .. 9.0
  )
  assertEquals(
    first.map((r) => r.text),
    ['One two three.', 'Four five six seven']
  )

  // Chunk 1 starts at 7.5 (inside chunk 0's tail) and hears the sentence through.
  const second = sentenceRowsForChunk(
    stored(first),
    chunk('five six seven eight nine. Ten eleven.', 8.0, 0.5),
    7.5
  )

  // The provisional sentence is rewritten at its own ordinal, whole.
  assertEquals(second[0].ordinal, 1)
  assertEquals(second[0].text, 'Four five six seven eight nine.')
  assertEquals(
    second[0].words.map((w) => w.word),
    ['Four', 'five', 'six', 'seven', 'eight', 'nine']
  )
  // The next sentence holds only its own words — nothing carried over.
  assertEquals(second[1].ordinal, 2)
  assertEquals(second[1].text, 'Ten eleven.')
  assertEquals(
    second[1].words.map((w) => w.word),
    ['Ten', 'eleven']
  )

  const table = upsert(first, second)
  assertDisplaysMatchText(table)
  const all = table.flatMap((r) => r.words)
  for (let i = 1; i < all.length; i++) assert(all[i].start >= all[i - 1].end - 1e-9)
})

Deno.test('seam: the join word is matched across chunks even when times differ slightly', () => {
  const left: Word[] = displayWords([], tokens('a b c d e', 0, 1))
  // The right chunk heard "c d e" 0.2 s earlier, then went on.
  const right: Word[] = displayWords(
    [],
    [
      { word: 'c', start: 1.8, end: 2.5 },
      { word: 'd', start: 2.8, end: 3.5 },
      { word: 'e', start: 3.8, end: 4.5 },
      { word: 'f', start: 4.8, end: 5.5 }
    ]
  )
  const { words, kept } = joinAtSeam(left, right, 2)
  assertEquals(
    words.map((w) => w.word),
    ['a', 'b', 'c', 'd', 'e', 'f']
  )
  assert(kept >= 2 && kept <= 4)
})

Deno.test('seam: with no matching words it cuts at the overlap midpoint, times never backwards', () => {
  const left = displayWords([], tokens('alpha beta gamma delta', 0, 1)) // 0 .. 3.8
  const right = displayWords(
    [],
    [
      { word: 'one', start: 2.1, end: 2.9 },
      { word: 'two', start: 2.95, end: 3.6 },
      { word: 'three', start: 3.7, end: 4.5 }
    ]
  )
  // Overlap [2, 3.8]: midpoint 2.9. Left keeps words starting before it; right
  // contributes words starting at or after it.
  const { words, kept } = joinAtSeam(left, right, 2)
  assertEquals(kept, 3)
  assertEquals(
    words.map((w) => w.word),
    ['alpha', 'beta', 'gamma', 'two', 'three']
  )
  // Overlap [2.5, 3.8]: midpoint 3.15 keeps 'delta' (3.0 .. 3.8), so a right-hand
  // word heard at 3.2 would start before it ends — it's clamped forward instead.
  const clash = joinAtSeam(left, [{ word: 'x', display: 'x ', start: 3.2, end: 4 }], 2.5)
  assertEquals(
    clash.words.map((w) => w.word),
    ['alpha', 'beta', 'gamma', 'delta', 'x']
  )
  assertEquals(clash.words.at(-1)!.start, 3.8)
  for (let i = 1; i < clash.words.length; i++)
    assert(clash.words[i].start >= clash.words[i - 1].end)
})

Deno.test('seam: a replayed chunk writes nothing new, so the rows stay the same', () => {
  const first = sentenceRowsForChunk([], chunk('One two three. Four five six seven', 6, 0.5))
  const secondChunk = chunk('five six seven eight nine. Ten eleven.', 8.0, 0.5)
  const second = sentenceRowsForChunk(stored(first), secondChunk, 7.5)
  const table = upsert(first, second)

  const replay = sentenceRowsForChunk(stored(table), secondChunk, 7.5)
  assertEquals(upsert(table, replay), table)

  // Replaying the first chunk over the finished table is a no-op too.
  const replayFirst = sentenceRowsForChunk(
    stored(table),
    chunk('One two three. Four five six seven', 6, 0.5),
    0
  )
  assertEquals(upsert(table, replayFirst), table)
})

Deno.test('seam: a terminated stored tail is kept and new sentences append after it', () => {
  const first = sentenceRowsForChunk([], chunk('One two three.', 0, 0.5)) // 0 .. 1.4
  const second = sentenceRowsForChunk(stored(first), chunk('Four five.', 3, 0.5), 3)
  assertEquals(
    second.map((r) => [r.ordinal, r.text]),
    [[1, 'Four five.']]
  )
  // paragraph_gap is the silence before the sentence: 3 - 1.4.
  assertEquals(Math.round(second[0].paragraph_gap * 100) / 100, 1.6)
})

Deno.test('rows: paragraph_gap is the silence before each sentence, 0 at ordinal 0', () => {
  const rows = sentenceRowsForChunk([], {
    segments: [{ start: 50, end: 60, text: 'First. Second.' }],
    words: [
      { word: 'First', start: 50, end: 51 },
      { word: 'Second', start: 53, end: 54 }
    ]
  })
  assertEquals(
    rows.map((r) => r.paragraph_gap),
    [0, 2]
  )
  assertEquals(rows[0].start_seconds, 50)
  assertEquals(rows[1].end_seconds, 54)
})
