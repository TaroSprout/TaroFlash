export type ElementSize = { width: number; height: number }

type SizeListener = (size: ElementSize) => void

const listeners = new Map<Element, SizeListener>()

let observer: ResizeObserver | null = null

function entrySize(entry: ResizeObserverEntry): ElementSize {
  const box = entry.contentBoxSize?.[0]

  if (box) return { width: box.inlineSize, height: box.blockSize }

  return { width: entry.contentRect.width, height: entry.contentRect.height }
}

function onResize(entries: ResizeObserverEntry[]) {
  for (const entry of entries) {
    const size = entrySize(entry)
    listeners.get(entry.target)?.(size)
  }
}

function sharedObserver(): ResizeObserver {
  observer ??= new ResizeObserver(onResize)

  return observer
}

export function readElementSize(el: Element): ElementSize {
  return { width: el.clientWidth, height: el.clientHeight }
}

export function observeElementSize(el: Element, onSize: SizeListener): () => void {
  listeners.set(el, onSize)
  sharedObserver().observe(el)

  return () => {
    if (listeners.get(el) !== onSize) return

    listeners.delete(el)
    observer?.unobserve(el)
  }
}
