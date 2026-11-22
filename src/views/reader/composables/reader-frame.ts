import { useTemplateRef, type MaybeRefOrGetter, type ShallowRef } from 'vue'
import { provideColumn } from '@/layout-context'
import { useReaderLayout } from './reader-layout'
import type { ReaderPhase } from './reader-phase'
import { useResizeFreeze } from './resize-freeze'

export type ReaderFrameOptions = {
  viewport: Readonly<ShallowRef<HTMLElement | null>>
  layers: () => (HTMLElement | null | undefined)[]
  phase: MaybeRefOrGetter<ReaderPhase>
}

export function useReaderFrame(options: ReaderFrameOptions) {
  const { viewport, layers, phase } = options

  const host = useTemplateRef<HTMLElement>('reader-column')
  const column = provideColumn(host, 'reader')

  const freeze = useResizeFreeze({
    viewport,
    column_width: column.width,
    layers,
    phase
  })

  const layout = useReaderLayout({
    width: freeze.viewport_width,
    height: freeze.viewport_height,
    column
  })

  return { ...freeze, layout }
}
