import { onMounted, readonly, ref, watch } from 'vue'
import type { Ref } from 'vue'

export type ReaderLocatorOptions = {
  // The key (first word) of the laid-out spread holding `word`, or undefined when
  // no laid-out page holds it.
  spreadKeyOf: (word: number) => number | undefined
}

export type ReaderLocator = {
  // The reading position: a word index. Playback moves it while the pages follow,
  // a page turn moves it to the first word of the turned-to spread, and a resume
  // moves it to the resume word.
  locator: Readonly<Ref<number>>
  // The word the pages fold out from. It holds still while the locator stays on a
  // laid-out page — moving it with every played word would start a fresh page at
  // each word — and moves only when the locator lands off one.
  fold_anchor: Readonly<Ref<number>>
  moveTo: (word: number) => void
}

/**
 * The one reading position the reader keeps, and the fold anchor derived from it.
 *
 * When the locator lands off every laid-out page, the fold re-anchors: a locator
 * that moved (a resume, a seek past what is measured) anchors on itself; one that
 * stayed put while the pages emptied (a re-measure for a new width or text size)
 * anchors on the start of the spread that last held it, so the reader comes back
 * to the page they were on.
 */
export function useReaderLocator(options: ReaderLocatorOptions): ReaderLocator {
  const { spreadKeyOf } = options

  const locator = ref(0)
  const fold_anchor = ref(0)

  // Watched from mount: the spreads come from pages the caller folds from `fold_anchor` later.
  onMounted(() => {
    watch([locator, () => spreadKeyOf(locator.value)], ([word, start]) => place(word, start), {
      immediate: true
    })
  })

  // Where the locator last sat on a laid-out spread.
  let held: { word: number; start: number } | undefined

  function moveTo(word: number) {
    if (word >= 0) locator.value = word
  }

  function place(word: number, start: number | undefined) {
    if (start !== undefined) {
      held = { word, start }
      return
    }

    fold_anchor.value = held?.word === word ? held.start : word
  }

  return { locator: readonly(locator), fold_anchor: readonly(fold_anchor), moveTo }
}
