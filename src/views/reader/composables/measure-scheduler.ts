import { onBeforeUnmount, shallowRef, toValue, type MaybeRefOrGetter, type ShallowRef } from 'vue'
import type { ParagraphGeometry } from '@/utils/reader/measure'
import { clampParagraph } from '@/utils/reader/paragraph-run'

type IdleDeadline = { timeRemaining: () => number }

const MIN_SLICE_MS = 3
// Paragraphs put in the hidden host at once. Rendering a whole book there in one go
// freezes the page for as long as it takes to lay out every word.
const RENDER_BATCH = 12

function scheduleIdle(run: (deadline: IdleDeadline) => void): () => void {
  const ric = (globalThis as { requestIdleCallback?: typeof requestIdleCallback })
    .requestIdleCallback

  if (ric) {
    const handle = ric(run, { timeout: 500 })
    const cic = (globalThis as { cancelIdleCallback?: typeof cancelIdleCallback })
      .cancelIdleCallback
    return () => cic?.(handle)
  }

  const timer = setTimeout(() => run({ timeRemaining: () => MIN_SLICE_MS }), 16)
  return () => clearTimeout(timer)
}

// The `count` nearest paragraphs to the anchor that this width hasn't measured
// yet — scanning outward so measurement always ripples from the reading position,
// re-prioritising around a new anchor after a seek.
function nearestUnmeasured(
  map: Map<number, ParagraphGeometry>,
  total: number,
  anchor_paragraph: number,
  count: number
): number[] {
  const anchor = clampParagraph(anchor_paragraph, total)
  const targets: number[] = []

  if (total === 0) return targets

  if (!map.has(anchor)) targets.push(anchor)

  for (let r = 1; r < total && targets.length < count; r++) {
    const ahead = anchor + r
    if (ahead < total && !map.has(ahead)) targets.push(ahead)

    const behind = anchor - r
    if (behind >= 0 && !map.has(behind) && targets.length < count) targets.push(behind)
  }

  return targets
}

export type MeasureSchedulerOptions = {
  measure_host: Readonly<ShallowRef<HTMLElement | null>>
  width: MaybeRefOrGetter<number>
  anchor_paragraph: MaybeRefOrGetter<number>
  targetMap: () => Map<number, ParagraphGeometry>
  targetTotal: () => number
  measureParagraph: (host: HTMLElement, position: number) => boolean
  commitIfWhole: () => boolean
}

export function useMeasureScheduler(options: MeasureSchedulerOptions) {
  const { measure_host, width, anchor_paragraph, targetMap, targetTotal } = options
  const { measureParagraph, commitIfWhole } = options

  // The array positions rendered into the hidden host for measuring now.
  const batch = shallowRef<number[]>([])

  let alive = true
  let cancel_idle: (() => void) | undefined

  onBeforeUnmount(() => {
    alive = false
    cancel_idle?.()
  })

  function fillBatch() {
    const anchor = toValue(anchor_paragraph)
    const map = targetMap()
    const total = targetTotal()
    batch.value = nearestUnmeasured(map, total, anchor, RENDER_BATCH)
  }

  function clearBatch() {
    batch.value = []
  }

  function cancel() {
    cancel_idle?.()
  }

  function pump() {
    cancel_idle = scheduleIdle(step)
  }

  function nextInBatch(): number | undefined {
    const map = targetMap()
    return batch.value.find((position) => !map.has(position))
  }

  function step(deadline: IdleDeadline) {
    if (!alive) return

    const host = measure_host.value
    const w = toValue(width)

    if (!host || w <= 0) return

    // At least one paragraph per tick — the idle deadline forced by the timeout
    // can be near zero, and progress must not stall behind a busy main thread.
    let position = nextInBatch()
    while (position !== undefined) {
      if (!measureParagraph(host, position)) break
      if (deadline.timeRemaining() <= MIN_SLICE_MS) break
      position = nextInBatch()
    }

    if (commitIfWhole()) return

    // The batch is done: render the next one, measured once it is in the DOM.
    if (nextInBatch() === undefined) fillBatch()

    if (targetMap().size < targetTotal()) pump()
  }

  return { batch, fillBatch, clearBatch, cancel, pump }
}
