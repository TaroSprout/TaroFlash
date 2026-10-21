import type { MeasuredWord } from './pagination'

export type WordGeometry = {
  index: number
  paragraph_index: number
  top: number
  bottom: number
}

// The measured band of one sentence starting in a paragraph, keyed by its first word.
export type SentenceBand = {
  word_index: number
  height: number
}

export type ParagraphGeometry = {
  paragraph_index: number
  height: number
  bands: SentenceBand[]
  words: WordGeometry[]
}

export type BookGeometry = {
  paragraphs: ParagraphGeometry[]
  gap: number
}

export function stitchMeasuredWords(book: BookGeometry): MeasuredWord[] {
  const words: MeasuredWord[] = []

  let offset = 0

  book.paragraphs.forEach((paragraph, i) => {
    if (i > 0) offset += book.gap

    for (const word of paragraph.words) {
      words.push({
        index: word.index,
        paragraph_index: word.paragraph_index,
        top: offset + word.top,
        bottom: offset + word.bottom
      })
    }

    offset += paragraph.height
  })

  return words
}
