import { describe, test, expect } from 'vite-plus/test'
import {
  groupSentencesIntoParagraphs,
  mergeSentencesToParagraph,
  cleanTerm,
  markTermInSentence,
  PARAGRAPH_DENSITY_TARGET_LENGTHS,
  sentenceSeparator
} from '@/utils/transcript'

describe('PARAGRAPH_DENSITY_TARGET_LENGTHS', () => {
  test('long, medium, short map to target average sentences per paragraph of 4, 2, 1', () => {
    expect(PARAGRAPH_DENSITY_TARGET_LENGTHS).toEqual({ long: 4, medium: 2, short: 1 })
  })
})

describe('groupSentencesIntoParagraphs', () => {
  const sentence = (index, start, end, break_strength) => ({
    index,
    sentence: `sentence ${index}`,
    start,
    end,
    break_strength,
    words: []
  })

  test('returns an empty array for an empty input', () => {
    expect(groupSentencesIntoParagraphs([], 4)).toEqual([])
  })

  test('the first sentence always starts a new paragraph', () => {
    const sentences = [sentence(0, 0, 1, null)]
    const paragraphs = groupSentencesIntoParagraphs(sentences, 4)

    expect(paragraphs).toHaveLength(1)
    expect(paragraphs[0]).toHaveLength(1)
  })

  test('a lesson with no scored breaks and no forced breaks yields one paragraph', () => {
    const sentences = [sentence(0, 0, 1, null), sentence(1, 1, 2, null), sentence(2, 2, 3, null)]

    const paragraphs = groupSentencesIntoParagraphs(sentences, 1)

    expect(paragraphs).toHaveLength(1)
    expect(paragraphs[0]).toHaveLength(3)
  })

  test('an absent break_strength is treated the same as null — never a scored break', () => {
    const sentences = [
      { index: 0, sentence: 'a', start: 0, end: 1, words: [] },
      { index: 1, sentence: 'b', start: 1, end: 2, words: [] }
    ]

    expect(groupSentencesIntoParagraphs(sentences, 1)).toHaveLength(1)
  })

  test('a target of 1 (short) puts every sentence in its own paragraph', () => {
    const sentences = [sentence(0, 0, 1, 0.9), sentence(1, 1, 2, 0.8), sentence(2, 2, 3, 0.7)]

    const paragraphs = groupSentencesIntoParagraphs(sentences, 1)

    expect(paragraphs.map((p) => p.length)).toEqual([1, 1, 1])
  })

  test('breaks land at the highest-strength interior sentence starts', () => {
    const sentences = [
      sentence(0, 0, 1, null),
      sentence(1, 1, 2, 0.3),
      sentence(2, 2, 3, 0.9), // strongest — wins the single break budget
      sentence(3, 3, 4, 0.5)
    ]

    const paragraphs = groupSentencesIntoParagraphs(sentences, 2)

    expect(paragraphs).toHaveLength(2)
    expect(paragraphs[0].map((s) => s.index)).toEqual([0, 1])
    expect(paragraphs[1].map((s) => s.index)).toEqual([2, 3])
  })

  test('a null break_strength is never chosen over a lower-but-scored sentence', () => {
    const sentences = [
      sentence(0, 0, 1, null),
      sentence(1, 1, 2, null),
      sentence(2, 2, 3, 0.1) // the only scored candidate, however low
    ]

    const paragraphs = groupSentencesIntoParagraphs(sentences, 1)

    expect(paragraphs).toHaveLength(2)
    expect(paragraphs[1][0].index).toBe(2)
  })

  test('ties are broken toward the earlier sentence index', () => {
    const sentences = [
      sentence(0, 0, 1, null),
      sentence(1, 1, 2, 0.5),
      sentence(2, 2, 3, 0.5),
      sentence(3, 3, 4, 0.1)
    ]

    const paragraphs = groupSentencesIntoParagraphs(sentences, 2)

    expect(paragraphs).toHaveLength(2)
    expect(paragraphs[1][0].index).toBe(1)
  })

  test('force_break_starts matches a sentence start TIME, not its index', () => {
    const sentences = [sentence(0, 0, 1, null), sentence(1, 5, 6, null)]

    const paragraphs = groupSentencesIntoParagraphs(sentences, 4, new Set([5]))

    expect(paragraphs).toHaveLength(2)
    expect(paragraphs[1][0].index).toBe(1)
  })

  test('a forced break counts toward the budget, leaving fewer scored breaks to take', () => {
    const sentences = [
      sentence(0, 0, 1, null),
      sentence(1, 1, 2, 0.9), // strongest scored candidate
      sentence(2, 2, 3, 0.1)
    ]

    const paragraphs = groupSentencesIntoParagraphs(sentences, 1, new Set([2]))

    expect(paragraphs).toHaveLength(3)
    expect(paragraphs.map((p) => p[0].index)).toEqual([0, 1, 2])
  })

  test('a forced break can push the paragraph count above the target-derived budget', () => {
    const sentences = [
      sentence(0, 0, 1, null),
      sentence(1, 1, 2, null),
      sentence(2, 2, 3, null),
      sentence(3, 3, 4, null)
    ]

    const paragraphs = groupSentencesIntoParagraphs(sentences, 4, new Set([2]))

    expect(paragraphs).toHaveLength(2)
    expect(paragraphs[1][0].index).toBe(2)
  })

  test('preserves all sentences across paragraphs', () => {
    const sentences = [
      sentence(0, 0, 1, null),
      sentence(1, 1, 2, 0.9),
      sentence(2, 2, 3, 0.1),
      sentence(3, 3, 4, 0.9)
    ]
    const flat = groupSentencesIntoParagraphs(sentences, 2).flat()

    expect(flat).toHaveLength(4)
    expect(flat.map((s) => s.index)).toEqual([0, 1, 2, 3])
  })
})

describe('mergeSentencesToParagraph', () => {
  const sentence = (index, sentence_text, start, end, words, translation) => ({
    index,
    sentence: sentence_text,
    start,
    end,
    translation,
    words
  })

  test('concatenates source sentences with a space, joined', () => {
    const group = [sentence(0, 'Hello world.', 0, 1, []), sentence(1, 'How are you?', 1, 2, [])]

    expect(mergeSentencesToParagraph(group).sentence).toBe('Hello world. How are you?')
  })

  test('runs sentences of a space-less script together', () => {
    const group = [sentence(0, '今日は。', 0, 1, []), sentence(1, '元気です。', 1, 2, [])]

    expect(mergeSentencesToParagraph(group).sentence).toBe('今日は。元気です。')
  })

  test('joins the sentence translations, skipping sentences with none', () => {
    const group = [
      sentence(0, 'a', 0, 1, [], 'こんにちは'),
      sentence(1, 'b', 1, 2, [], undefined),
      sentence(2, 'c', 2, 3, [], 'お元気ですか')
    ]

    expect(mergeSentencesToParagraph(group).translation).toBe('こんにちは お元気ですか')
  })

  test('leaves translation undefined when no sentence in the group has one', () => {
    const group = [sentence(0, 'a', 0, 1, []), sentence(1, 'b', 1, 2, [])]

    expect(mergeSentencesToParagraph(group).translation).toBeUndefined()
  })

  test('keeps the first sentence index as the merged paragraph identity', () => {
    const group = [sentence(5, 'a', 0, 1, []), sentence(6, 'b', 1, 2, [])]

    expect(mergeSentencesToParagraph(group).index).toBe(5)
  })

  test('spans from the first sentence start to the last sentence end', () => {
    const group = [sentence(0, 'a', 1.5, 2.5, []), sentence(1, 'b', 2.5, 4, [])]

    const merged = mergeSentencesToParagraph(group)
    expect(merged.start).toBe(1.5)
    expect(merged.end).toBe(4)
  })

  test('flattens words from every sentence, keeping their global indices', () => {
    const group = [
      sentence(0, 'a', 0, 1, [
        { index: 0, display: 'a' },
        { index: 1, display: 'b' }
      ]),
      sentence(1, 'c', 1, 2, [{ index: 2, display: 'c' }])
    ]

    const merged = mergeSentencesToParagraph(group)
    expect(merged.words.map((w) => w.index)).toEqual([0, 1, 2])
  })
})

describe('cleanTerm', () => {
  test('strips trailing punctuation and whitespace', () => {
    expect(cleanTerm('world. ')).toBe('world')
    expect(cleanTerm('you?')).toBe('you')
  })

  test('strips leading punctuation', () => {
    expect(cleanTerm('"Hello')).toBe('Hello')
  })

  test('strips CJK punctuation', () => {
    expect(cleanTerm('你好，')).toBe('你好')
    expect(cleanTerm('吗？')).toBe('吗')
  })

  test('keeps punctuation inside a term', () => {
    expect(cleanTerm("don't.")).toBe("don't")
    expect(cleanTerm('well-being,')).toBe('well-being')
  })

  test('returns empty string for punctuation-only tokens', () => {
    expect(cleanTerm('…')).toBe('')
    expect(cleanTerm('  ')).toBe('')
  })
})

describe('markTermInSentence', () => {
  const w = (display, index) => ({ display, index, start: 0 })

  test('returns sentence unchanged when term appears exactly once', () => {
    const words = [w('go ', 0), w('or ', 1), w('stop', 2)]
    expect(markTermInSentence('go or stop', words, 0, 'go')).toBe('go or stop')
  })

  test('returns sentence unchanged when term does not appear', () => {
    const words = [w('go ', 0), w('or ', 1), w('stop', 2)]
    expect(markTermInSentence('go or stop', words, 0, 'run')).toBe('go or stop')
  })

  test('marks first occurrence when word 0 is selected (first of two identical terms)', () => {
    const words = [w('go ', 0), w('or ', 1), w('go', 2)]
    expect(markTermInSentence('go or go', words, 0, 'go')).toBe('[go] or go')
  })

  test('marks second occurrence when a preceding word advances the cursor past the first', () => {
    const words = [w('go ', 0), w('or ', 1), w('go', 2)]
    expect(markTermInSentence('go or go', words, 2, 'go')).toBe('go or [go]')
  })

  test('CJK/space-less script marks the correct occurrence', () => {
    const words = [w('今天', 0), w('天气', 1), w('今天', 2), w('很冷', 3)]
    expect(markTermInSentence('今天天气今天很冷', words, 2, '今天')).toBe('今天天气[今天]很冷')
  })

  test('returns sentence unchanged when term appears only once even though words have other content', () => {
    const words = [w('the ', 0), w('quick ', 1), w('fox', 2)]
    expect(markTermInSentence('the quick fox', words, 1, 'quick')).toBe('the quick fox')
  })
})

describe('sentenceSeparator', () => {
  test('is a space for a spaced script', () => {
    expect(sentenceSeparator('Hello world.')).toBe(' ')
  })

  test('is empty for Chinese and Japanese', () => {
    expect(sentenceSeparator('你好。')).toBe('')
    expect(sentenceSeparator('こんにちは。')).toBe('')
  })
})
