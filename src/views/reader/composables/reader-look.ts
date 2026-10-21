import { computed } from 'vue'
import type { ComputedRef } from 'vue'
import { useReaderPrefs, type ReaderTextSize } from './reader-prefs'

export type ReaderType = {
  // The page's base text size and line height; the line height leaves room for the reading.
  text: string
  // The reading (pinyin, furigana) above each word.
  reading: string
}

// One scale on a phone and one from sm up, each on a 2.5 line height.
const READER_TYPES: Record<ReaderTextSize, ReaderType> = {
  small: { text: 'text-2xl leading-[2.5] sm:text-3xl', reading: 'text-[10px] sm:text-sm' },
  medium: { text: 'text-3xl leading-[2.5] sm:text-4xl', reading: 'text-sm sm:text-base' },
  large: { text: 'text-4xl leading-[2.5] sm:text-6xl', reading: 'text-base sm:text-lg' }
}

// The reader's chosen type scale, shared by the page and the hidden measure so both wrap alike.
export function useReaderType(): ComputedRef<ReaderType> {
  const { text_size } = useReaderPrefs()
  return computed(() => READER_TYPES[text_size.value] ?? READER_TYPES.medium)
}
