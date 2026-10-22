import { describe, test, expect } from 'vite-plus/test'
import { chapterStarts, sameSentences, sentencesFromRows } from '@/utils/lesson/transcript'

const row = (over) => ({
  ordinal: 0,
  start_seconds: 0,
  end_seconds: 1,
  text: 'hi',
  words: [],
  paragraph_gap: 0,
  break_strength: null,
  translation: null,
  readings: null,
  chapter_title: null,
  ...over
})

const w = (word, start, display) => ({
  word,
  start,
  end: start + 0.3,
  ...(display === undefined ? {} : { display })
})

const displays = (sentence) => sentence.words.map((word) => word.display)

describe('sentencesFromRows', () => {
  test('builds one sentence per row, in order, indexed by position', () => {
    const sentences = sentencesFromRows([
      row({ ordinal: 3, text: 'One.', start_seconds: 0, end_seconds: 1 }),
      row({ ordinal: 7, text: 'Two.', start_seconds: 1, end_seconds: 2 })
    ])

    expect(sentences.map((s) => [s.index, s.sentence, s.start, s.end])).toEqual([
      [0, 'One.', 0, 1],
      [1, 'Two.', 1, 2]
    ])
  })

  test("each sentence's words are its own row's, whatever their timing", () => {
    // The second row's first word starts before the first row ends — an old
    // chunk seam. It still belongs to its own row.
    const sentences = sentencesFromRows([
      row({ text: 'a b', start_seconds: 0, end_seconds: 2, words: [w('a', 0), w('b', 1.5)] }),
      row({ text: 'c', start_seconds: 2, end_seconds: 3, words: [w('c', 1.4)] })
    ])

    expect(sentences[0].words.map((x) => x.start)).toEqual([0, 1.5])
    expect(sentences[1].words.map((x) => x.start)).toEqual([1.4])
  })

  test('word indices run across the whole book', () => {
    const sentences = sentencesFromRows([
      row({ text: 'a b', words: [w('a', 0), w('b', 0.5)] }),
      row({ text: 'c', words: [w('c', 1)] }),
      row({ text: 'd e', words: [w('d', 2), w('e', 2.5)] })
    ])

    expect(sentences.flatMap((s) => s.words.map((x) => x.index))).toEqual([0, 1, 2, 3, 4])
  })

  test("uses each word's stored display as is", () => {
    const [sentence] = sentencesFromRows([
      row({
        text: 'Hello, world.',
        words: [w('Hello', 0, 'Hello, '), w('world', 0.5, 'world. ')]
      })
    ])

    expect(displays(sentence)).toEqual(['Hello, ', 'world. '])
  })

  test('carries start, end and the index-aligned reading onto each word', () => {
    const [sentence] = sentencesFromRows([
      row({
        text: '猫がいる',
        words: [w('猫', 0, '猫'), w('が', 0.3, 'が'), w('いる', 0.6, 'いる')],
        readings: ['ねこ', null, '']
      })
    ])

    expect(sentence.words).toEqual([
      { display: '猫', start: 0, end: 0.3, index: 0, reading: 'ねこ' },
      { display: 'が', start: 0.3, end: 0.6, index: 1, reading: undefined },
      { display: 'いる', start: 0.6, end: expect.closeTo(0.9), index: 2, reading: undefined }
    ])
  })

  test('carries translation, paragraph gap and break strength from the row', () => {
    const [sentence] = sentencesFromRows([
      row({ translation: 'Hi', paragraph_gap: 1.2, break_strength: 0.7 })
    ])

    expect(sentence.translation).toBe('Hi')
    expect(sentence.paragraph_gap).toBe(1.2)
    expect(sentence.break_strength).toBe(0.7)
  })

  test('leaves translation undefined when the row has none yet', () => {
    expect(sentencesFromRows([row({ translation: null })])[0].translation).toBeUndefined()
  })

  describe('a row stored without displays', () => {
    test("slices the row's own text, keeping punctuation, and adds a space after", () => {
      const [sentence] = sentencesFromRows([
        row({ text: 'Hello, world.', words: [w('Hello', 0), w('world', 0.5)] })
      ])

      expect(displays(sentence)).toEqual(['Hello, ', 'world. '])
    })

    test('adds no space after a sentence in a space-less script', () => {
      const [sentence] = sentencesFromRows([
        row({ text: '猫がいる。', words: [w('猫', 0), w('が', 0.3), w('いる', 0.6)] })
      ])

      expect(displays(sentence)).toEqual(['猫', 'が', 'いる。'])
    })

    test('searches only its own text, never a neighbour', () => {
      // "b" is missing from the second row's text; it must not be found in the first.
      const sentences = sentencesFromRows([
        row({ text: 'a b', words: [w('a', 0), w('b', 0.5)] }),
        row({ text: 'five c', words: [w('5', 1), w('c', 1.5)] })
      ])

      expect(displays(sentences[0])).toEqual(['a ', 'b '])
      expect(displays(sentences[1]).join('')).toBe('five c ')
    })

    test('the displays tile the text with nothing lost', () => {
      const [sentence] = sentencesFromRows([
        row({ text: 'A B, c.', words: [w('A', 0), w('B', 0.3), w('c', 0.6)] })
      ])

      expect(displays(sentence).join('')).toBe('A B, c. ')
    })

    test('a row with no words yields a sentence with no words', () => {
      expect(sentencesFromRows([row({ text: 'no words' })])[0].words).toEqual([])
    })
  })

  test('mixes rows with and without displays, each by its own rule', () => {
    const sentences = sentencesFromRows([
      row({ text: 'Old one.', words: [w('Old', 0), w('one', 0.5)] }),
      row({ text: 'New one.', words: [w('New', 1, 'New '), w('one', 1.5, 'one. ')] })
    ])

    expect(sentences.flatMap(displays).join('')).toBe('Old one. New one. ')
  })
})

describe('chapterStarts', () => {
  test('holds the start of each row that opens a chapter', () => {
    const starts = chapterStarts([
      row({ start_seconds: 0, chapter_title: 'One' }),
      row({ start_seconds: 4 }),
      row({ start_seconds: 9, chapter_title: 'Two' })
    ])

    expect([...starts]).toEqual([0, 9])
  })
})

describe('sameSentences', () => {
  const build = (over = {}) =>
    sentencesFromRows([row({ text: 'a b', words: [w('a', 0), w('b', 0.5)], ...over })])

  test('is true for two builds of the same rows', () => {
    expect(sameSentences(build(), build())).toBe(true)
  })

  test('is false once a translation lands', () => {
    expect(sameSentences(build(), build({ translation: 'A B' }))).toBe(false)
  })

  test('is false once a reading lands', () => {
    expect(sameSentences(build(), build({ readings: ['ei', null] }))).toBe(false)
  })

  test('is false once a paragraph break is scored', () => {
    expect(sameSentences(build(), build({ break_strength: 0.4 }))).toBe(false)
  })

  test('is false for a different number of sentences', () => {
    expect(sameSentences(build(), [])).toBe(false)
  })
})
