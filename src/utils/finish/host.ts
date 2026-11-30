import type { CanvasFactory } from './context'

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
