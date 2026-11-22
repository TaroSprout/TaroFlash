import {
  computed,
  inject,
  provide,
  ref,
  toValue,
  watch,
  type ComputedRef,
  type InjectionKey,
  type MaybeRefOrGetter,
  type Ref
} from 'vue'
import { useColumnWidth } from '@/composables/ui'
import { useLayoutContext, useSafeInsets } from '@/layout-context'
import { readerLayout, type ReaderLayout, type ReaderScreen } from '@/utils/reader/layout'
import { useReaderPrefs } from './reader-prefs'

export const readerLayoutKey: InjectionKey<ComputedRef<ReaderLayout>> = Symbol('readerLayout')

export type ReaderLayoutOptions = {
  // The reader viewport's committed size.
  width: MaybeRefOrGetter<number>
  height: MaybeRefOrGetter<number>
  el: Readonly<Ref<HTMLElement | null>>
}

/**
 * The reader's layout spec, provided to everything under it. The reader column's screen
 * is read as the viewport size commits, so a resize swaps the whole spec at once
 * rather than its screen running ahead of its size.
 */
export function useReaderLayout(options: ReaderLayoutOptions): ComputedRef<ReaderLayout> {
  const { width, height, el } = options
  const live = useLiveScreen(el)
  const { text_size } = useReaderPrefs()
  const insets = useSafeInsets()
  const { answer } = useLayoutContext()

  const screen = ref<ReaderScreen>(live.value)
  const rem = ref(rootRem())

  const layout = computed(() =>
    readerLayout({
      width: toValue(width),
      height: toValue(height),
      screen: screen.value,
      text_size: text_size.value,
      rem: rem.value,
      safe_bottom: insets.value?.bottom ?? 0,
      side_dock: answer.value?.layout_mode === 'side-dock'
    })
  )

  provide(readerLayoutKey, layout)

  watch(
    [() => toValue(width), () => toValue(height)],
    () => {
      screen.value = live.value
      rem.value = rootRem()
    },
    { flush: 'sync' }
  )

  return layout
}

/**
 * The layout of the reader this sits in. Outside one it falls back to the base screen,
 * with no viewport to size pages from.
 */
export function injectReaderLayout(): ComputedRef<ReaderLayout> {
  const provided = inject(readerLayoutKey, null)

  if (provided) return provided

  const { text_size } = useReaderPrefs()
  return computed(() =>
    readerLayout({ width: 0, height: 0, screen: 'base', text_size: text_size.value })
  )
}

function useLiveScreen(el: Readonly<Ref<HTMLElement | null>>): Readonly<Ref<ReaderScreen>> {
  const { atLeast } = useColumnWidth(el, 'reader')
  const from_sm = atLeast('--column-reader-sm')
  const from_md = atLeast('--column-reader-md')
  const from_lg = atLeast('--column-reader-lg')

  return computed(() => {
    if (from_lg.value) return 'lg'
    if (from_md.value) return 'md'
    if (from_sm.value) return 'sm'

    return 'base'
  })
}

function rootRem(): number {
  if (typeof document === 'undefined') return 16

  return parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
}
