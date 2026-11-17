import {
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  toValue,
  watch,
  type MaybeRefOrGetter,
  type Ref,
  type ShallowRef
} from 'vue'
import { useColumnWidth } from '@/composables/ui/column-width'
import { revealSnapshot, scaleSnapshot, takeSnapshot } from '@/utils/animations/reader-freeze'
import { nextFrame } from '@/utils/next-frame'
import type { ReaderPhase, ResizeStage } from './reader-phase'

const SETTLE_MS = 300

export type ResizeFreezeOptions = {
  viewport: Readonly<ShallowRef<HTMLElement | null>>
  // The layers the snapshot copies: everything the reader shows over the viewport.
  layers: () => (HTMLElement | null | undefined)[]
  // The reader's phase: the snapshot reveals once a committed size stops settling.
  phase: MaybeRefOrGetter<ReaderPhase>
}

export type ResizeFreeze = {
  viewport_width: Ref<number>
  viewport_height: Ref<number>
  stage: Ref<ResizeStage>
}

/**
 * Every resize, a drag or a single step, goes the same way: a blurred snapshot of
 * the reader covers it at the first change and stretches with the viewport, the new
 * size commits once the resize has been still for SETTLE_MS, and the snapshot fades
 * off when the reader's phase leaves `settling`: the new layout is ready. The reflow
 * and re-measure in between are never seen.
 */
export function useResizeFreeze(options: ResizeFreezeOptions): ResizeFreeze {
  const { viewport, layers, phase } = options

  const { width: reader_width } = useColumnWidth(viewport, 'reader')

  const viewport_width = ref(0)
  const viewport_height = ref(0)
  const stage = ref<ResizeStage>('idle')

  let settle_timer: ReturnType<typeof setTimeout> | undefined
  let observer: ResizeObserver | undefined
  let snapshot: HTMLElement | null = null
  // The size the snapshot was taken at: a commit mid-freeze doesn't change it.
  let snapshot_w = 0
  let snapshot_h = 0
  // Counts the resize's changes, so a settle overtaken by a later change stands down.
  let change = 0

  onMounted(() => {
    // Watched from mount: `phase` reads state the caller declares after this call.
    watch(
      () => toValue(phase) !== 'settling',
      (settled) => {
        if (settled) reveal()
      },
      { flush: 'post' }
    )

    observer = new ResizeObserver(onResize)
    if (viewport.value) observer.observe(viewport.value)
  })

  onBeforeUnmount(() => {
    clearTimeout(settle_timer)
    observer?.disconnect()
    snapshot?.remove()
  })

  watch(reader_width, onResize) // The only hook into width changes: useColumnWidth keeps its ResizeObserver private.

  function onResize() {
    const el = viewport.value

    if (!el) return

    const w = Math.round(reader_width.value)
    const h = el.clientHeight

    // While loading, the skeleton follows the size itself; a snapshot would freeze a blank page.
    if (viewport_width.value === 0 || toValue(phase) === 'loading') return commit(w, h)
    if (stage.value === 'idle' && w === viewport_width.value && h === viewport_height.value) return

    if (stage.value === 'idle') freeze(el)
    stage.value = 'resizing'
    change++
    if (snapshot) scaleSnapshot(snapshot, w / snapshot_w, h / snapshot_h)

    clearTimeout(settle_timer)
    settle_timer = setTimeout(() => settle(w, h), SETTLE_MS)
  }

  function freeze(host: HTMLElement) {
    snapshot_w = viewport_width.value
    snapshot_h = viewport_height.value
    const shown = layers().filter((layer): layer is HTMLElement => !!layer)
    snapshot = takeSnapshot(host, shown, { width: snapshot_w, height: snapshot_h })
  }

  async function settle(w: number, h: number) {
    const settling = change
    commit(w, h)

    // Committed only after the render: until it, the old layout still reads as ready.
    await nextTick()
    await nextFrame()
    if (settling === change) stage.value = 'committed'
  }

  async function reveal() {
    if (stage.value !== 'committed') return

    stage.value = 'idle'

    const overlay = snapshot
    snapshot = null
    if (overlay) await revealSnapshot(overlay)
  }

  function commit(w: number, h: number) {
    viewport_width.value = w
    viewport_height.value = h
  }

  return { viewport_width, viewport_height, stage }
}
