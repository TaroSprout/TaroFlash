import { observeElementSize, readElementSize } from '@/layout-context'
import { watchMedia } from '@/platform/media-query'
import { defaultCanvas, type CanvasFactory } from './context'

export type FrameHost = {
  requestFrame: (callback: (now: number) => void) => number
  cancelFrame: (id: number) => void
}

export type MotionSource = { matches: () => boolean; stop: () => void }

export type ElementSize = { width: number; height: number }

export type FinishHost = FrameHost & {
  createCanvas: CanvasFactory
  dpr: () => number
  reducedMotion: (onChange: (reduced: boolean) => void) => MotionSource
  measureSize: (el: Element) => ElementSize
  observeSize: (el: Element, onResize: (size: ElementSize) => void) => () => void
  observeTheme: (onChange: () => void) => () => void
}

function observeTheme(onChange: () => void) {
  const observer = new MutationObserver(onChange)
  observer.observe(document.documentElement, { attributeFilter: ['data-mode'] })

  return () => observer.disconnect()
}

export function browserHost(): FinishHost {
  return {
    requestFrame: (callback) => requestAnimationFrame(callback),
    cancelFrame: (id) => cancelAnimationFrame(id),
    createCanvas: defaultCanvas,
    dpr: () => window.devicePixelRatio,
    reducedMotion: (onChange) => watchMedia('reduced-motion', onChange),
    measureSize: readElementSize,
    observeSize: observeElementSize,
    observeTheme
  }
}
