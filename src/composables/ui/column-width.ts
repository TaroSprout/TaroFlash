import { computed, onScopeDispose, readonly, ref, shallowRef, watch, type Ref } from 'vue'
import { COLUMN_TOKENS, type ColumnName, type KnownColumnToken } from '@/utils/width-lines'

type Measurement = {
  width: Ref<number>
  callers: number
}

export type ColumnWidth = {
  width: Readonly<Ref<number>>
  atLeast: (token: KnownColumnToken) => Readonly<Ref<boolean>>
}

const measurements = new Map<Element, Measurement>()

let observer: ResizeObserver | null = null

function contentWidth(el: Element): number {
  const style = getComputedStyle(el)
  const padding = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight)
  const border = parseFloat(style.borderLeftWidth) + parseFloat(style.borderRightWidth)

  const rect = el.getBoundingClientRect()

  return Math.max(0, rect.width - padding - border)
}

function onResize(entries: ResizeObserverEntry[]) {
  for (const entry of entries) {
    const measurement = measurements.get(entry.target)
    if (!measurement) continue

    measurement.width.value = entry.contentBoxSize[0]?.inlineSize ?? entry.contentRect.width
  }
}

function sharedObserver(): ResizeObserver {
  observer ??= new ResizeObserver(onResize)

  return observer
}

function claim(container: Element): Measurement {
  const existing = measurements.get(container)

  if (existing) {
    existing.callers += 1
    return existing
  }

  const initial_width = contentWidth(container)
  const measurement: Measurement = { width: ref(initial_width), callers: 1 }

  measurements.set(container, measurement)
  sharedObserver().observe(container)

  return measurement
}

function release(container: Element) {
  const measurement = measurements.get(container)

  if (!measurement) return

  measurement.callers -= 1

  if (measurement.callers > 0) return

  measurements.delete(container)
  observer?.unobserve(container)
}

function containerOf(el: HTMLElement, column: ColumnName): Element | null {
  return el.closest(`[data-column='${column}']`)
}

export function useColumnWidth(
  el: Readonly<Ref<HTMLElement | null | undefined>>,
  column: ColumnName
): ColumnWidth {
  const container = shallowRef<Element | null>(null)
  const measurement = shallowRef<Measurement | null>(null)

  const width = computed(() => measurement.value?.width.value ?? 0)

  onScopeDispose(() => {
    if (container.value) release(container.value)
  })

  function atLeast(token: KnownColumnToken) {
    return computed(() => width.value >= COLUMN_TOKENS[token])
  }

  function attach(next: HTMLElement | null | undefined) {
    const next_container = next ? containerOf(next, column) : null

    if (next_container === container.value) return

    if (container.value) release(container.value)

    container.value = next_container
    measurement.value = next_container ? claim(next_container) : null
  }

  // A watcher, not onMounted: `el` swaps after mount (null behind a skeleton, or a component's `$el` changing).
  watch(el, attach, { immediate: true, flush: 'post' })

  return { width: readonly(width), atLeast }
}
