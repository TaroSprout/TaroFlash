import { nextTick, onBeforeUnmount, onMounted, ref, toValue, watch } from 'vue'
import type { MaybeRefOrGetter, Ref, ShallowRef } from 'vue'
import { revealSnapshot, scaleSnapshot, takeSnapshot } from '@/utils/animations/reader-freeze'

const SETTLE_MS = 300

export type ResizeFreezeOptions = {
  viewport: Readonly<ShallowRef<HTMLElement | null>>
  // The layers the snapshot copies: everything the reader shows over the viewport.
  layers: () => (HTMLElement | null | undefined)[]
  // True once the reading spread is laid out at the committed size.
  ready: MaybeRefOrGetter<boolean>
}

export type ResizeFreeze = {
  viewport_width: Ref<number>
  viewport_height: Ref<number>
  frozen: Ref<boolean>
}

/**
 * Every resize, a drag or a single step, goes the same way: a blurred snapshot of
 * the reader covers it at the first change and stretches with the viewport, the new
 * size commits once the resize has been still for SETTLE_MS, and the snapshot fades
 * off when the new layout is ready. The reflow and re-measure in between are never
 * seen.
 */
export function useResizeFreeze(options: ResizeFreezeOptions): ResizeFreeze {
  const { viewport, layers, ready } = options

  const viewport_width = ref(0)
  const viewport_height = ref(0)
  const frozen = ref(false)

  let settle_timer: ReturnType<typeof setTimeout> | undefined
  let observer: ResizeObserver | undefined
  let snapshot: HTMLElement | null = null
  // The size the snapshot was taken at: a commit mid-freeze doesn't change it.
  let snapshot_w = 0
  let snapshot_h = 0
  let committed = false

  onMounted(() => {
    // Watched from mount: `ready` may read state the caller declares after this call.
    watch(
      () => toValue(ready),
      (now_ready) => {
        if (now_ready) reveal()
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

  function onResize() {
    const el = viewport.value
    if (!el) return

    const w = el.clientWidth
    const h = el.clientHeight

    if (viewport_width.value === 0) return commit(w, h)
    if (!frozen.value && w === viewport_width.value && h === viewport_height.value) return

    if (!frozen.value) freeze(el)
    committed = false
    if (snapshot) scaleSnapshot(snapshot, w / snapshot_w, h / snapshot_h)

    clearTimeout(settle_timer)
    settle_timer = setTimeout(() => settle(w, h), SETTLE_MS)
  }

  function freeze(host: HTMLElement) {
    frozen.value = true
    snapshot_w = viewport_width.value
    snapshot_h = viewport_height.value
    const shown = layers().filter((layer): layer is HTMLElement => !!layer)
    snapshot = takeSnapshot(host, shown, { width: snapshot_w, height: snapshot_h })
  }

  async function settle(w: number, h: number) {
    commit(w, h)
    committed = true

    // A size that changes no layout leaves `ready` true throughout, so look after the render.
    await nextTick()
    await new Promise((resolve) => requestAnimationFrame(resolve))
    if (toValue(ready)) reveal()
  }

  async function reveal() {
    if (!frozen.value || !committed) return

    committed = false
    frozen.value = false

    const overlay = snapshot
    snapshot = null
    if (overlay) await revealSnapshot(overlay)
  }

  function commit(w: number, h: number) {
    viewport_width.value = w
    viewport_height.value = h
  }

  return { viewport_width, viewport_height, frozen }
}
