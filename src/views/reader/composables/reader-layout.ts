import { computed, inject, provide, ref, toValue, watch } from 'vue'
import type { ComputedRef, InjectionKey, MaybeRefOrGetter, Ref } from 'vue'
import { useMatchMedia } from '@/composables/ui/media-query'
import { readerLayout, type ReaderLayout, type ReaderScreen } from '@/utils/reader/layout'
import { useReaderPrefs } from './reader-prefs'

export const readerLayoutKey: InjectionKey<ComputedRef<ReaderLayout>> = Symbol('readerLayout')

export type ReaderLayoutOptions = {
  // The reader viewport's committed size.
  width: MaybeRefOrGetter<number>
  height: MaybeRefOrGetter<number>
}

/**
 * The reader's layout spec, provided to everything under it. The window's breakpoint
 * is read as the viewport size commits, so a resize swaps the whole spec at once
 * rather than its breakpoint running ahead of its size.
 */
export function useReaderLayout(options: ReaderLayoutOptions): ComputedRef<ReaderLayout> {
  const { width, height } = options
  const live = useLiveScreen()
  const { text_size } = useReaderPrefs()

  const screen = ref<ReaderScreen>(live.value)
  const rem = ref(rootRem())

  watch(
    [() => toValue(width), () => toValue(height)],
    () => {
      screen.value = live.value
      rem.value = rootRem()
    },
    { flush: 'sync' }
  )

  const layout = computed(() =>
    readerLayout({
      width: toValue(width),
      height: toValue(height),
      screen: screen.value,
      text_size: text_size.value,
      rem: rem.value
    })
  )

  provide(readerLayoutKey, layout)
  return layout
}

/**
 * The layout of the reader this sits in. Outside one it follows the window alone,
 * with no viewport to size pages from.
 */
export function injectReaderLayout(): ComputedRef<ReaderLayout> {
  const provided = inject(readerLayoutKey, null)

  if (provided) return provided

  const live = useLiveScreen()
  const { text_size } = useReaderPrefs()
  return computed(() =>
    readerLayout({ width: 0, height: 0, screen: live.value, text_size: text_size.value })
  )
}

function useLiveScreen(): Readonly<Ref<ReaderScreen>> {
  const below_sm = useMatchMedia('w<sm')
  const below_md = useMatchMedia('w<md')
  const below_lg = useMatchMedia('w<lg')

  return computed(() => {
    if (below_sm.value) return 'base'
    if (below_md.value) return 'sm'
    if (below_lg.value) return 'md'

    return 'lg'
  })
}

function rootRem(): number {
  if (typeof document === 'undefined') return 16

  return parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
}
