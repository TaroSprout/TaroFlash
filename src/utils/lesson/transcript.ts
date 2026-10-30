// Shape a lesson's stored lesson_sentences rows into the sentences the reader
// renders. Each sentence's words are its own row's words; nothing is regrouped by
// time or searched across the book.

import { sentenceSeparator } from '@/utils/transcript'
import type { DisplayWord, SentenceWords } from '@/utils/transcript'

/**
 * Build the reader's sentences from the rows, in order. A word's `index` runs
 * across the whole book, so it is also its position in the flat word list; a
 * sentence's `index` is its position in the returned list.
 *
 * @param rows - the lesson's sentences in playback order (ordinal ascending).
 */
export function sentencesFromRows(rows: LessonSentenceRow[]): SentenceWords[] {
  let next_word = 0

  return rows.map((row, i) => {
    const displays = wordDisplays(row)

    const words: DisplayWord[] = row.words.map((word, w) => ({
      display: displays[w],
      start: word.start,
      end: word.end,
      index: next_word + w,
      reading: row.readings?.[w] || undefined
    }))
    next_word += words.length

    return {
      index: i,
      sentence: row.text,
      translation: row.translation ?? undefined,
      start: row.start_seconds,
      end: row.end_seconds,
      paragraph_gap: row.paragraph_gap,
      break_strength: row.break_strength,
      words
    }
  })
}

/** The start times of the sentences that open a chapter. */
export function chapterStarts(rows: LessonSentenceRow[]): Set<number> {
  return new Set(rows.filter((row) => row.chapter_title).map((row) => row.start_seconds))
}

/**
 * Each word's display text. The stored `display` is used as is; a row stored
 * before the worker wrote it slices its own text instead.
 */
function wordDisplays(row: LessonSentenceRow): string[] {
  if (row.words.every((word) => word.display !== undefined)) {
    return row.words.map((word) => word.display as string)
  }

  return sliceDisplays(row)
}

/**
 * Partition a sentence's text into one slice per word, between consecutive word
 * positions: the first word claims any leading text and the last the trailing
 * tail, so the slices tile the text. A separator follows the last word unless the
 * script runs sentences together. A word not found in the text keeps its own token.
 */
function sliceDisplays(row: LessonSentenceRow): string[] {
  const text = row.text
  const bounds: number[] = []
  let cursor = 0

  for (const word of row.words) {
    const token = word.word.trim()
    const found = token ? text.indexOf(token, cursor) : -1
    bounds.push(found === -1 ? cursor : found)
    if (found !== -1) cursor = found + token.length
  }

  if (bounds.length) bounds[0] = 0
  bounds.push(text.length)

  const separator = sentenceSeparator(text)
  const last = row.words.length - 1

  return row.words.map((word, i) => {
    const display = text.slice(bounds[i], bounds[i + 1]) || word.word.trim()
    return i === last ? display.trimEnd() + separator : display
  })
}

/**
 * Whether two builds of a lesson's sentences render the same: same text,
 * timing, translations, paragraph scores, words and readings. A refetch that
 * changed nothing is skipped on this, so the reader doesn't lay out again.
 */
export function sameSentences(a: SentenceWords[], b: SentenceWords[]): boolean {
  if (a.length !== b.length) return false

  return a.every((sentence, i) => sameSentence(sentence, b[i]))
}

function sameSentence(a: SentenceWords, b: SentenceWords): boolean {
  if (
    a.sentence !== b.sentence ||
    a.translation !== b.translation ||
    a.start !== b.start ||
    a.end !== b.end ||
    a.paragraph_gap !== b.paragraph_gap ||
    a.break_strength !== b.break_strength ||
    a.words.length !== b.words.length
  ) {
    return false
  }

  return a.words.every((word, i) => {
    const other = b.words[i]
    return (
      word.index === other.index &&
      word.display === other.display &&
      word.start === other.start &&
      word.end === other.end &&
      word.reading === other.reading
    )
  })
}
