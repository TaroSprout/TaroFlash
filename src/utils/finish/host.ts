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
  observeSize: (el: Element, onResize: (size: ElementSize) => void) => () => void
  observeTheme: (onChange: () => void) => () => void
}

function observeTheme(onChange: () => void) {
  const observer = new MutationObserver(onChange)
  observer.observe(document.documentElement, { attributeFilter: ['data-mode'] })

  return () => observer.disconnect()
}

function stillMotion(): MotionSource {
  return { matches: () => false, stop: () => {} }
}

function unobservedSize() {
  return () => {}
}

export function browserHost(): FinishHost {
  return {
    requestFrame: (callback) => requestAnimationFrame(callback),
    cancelFrame: (id) => cancelAnimationFrame(id),
    createCanvas: defaultCanvas,
    dpr: () => window.devicePixelRatio,
    reducedMotion: stillMotion,
    observeSize: unobservedSize,
    observeTheme
  }
}
