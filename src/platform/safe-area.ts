import { Capacitor } from '@capacitor/core'

export type BottomChromeCoverListener = (is_covered: boolean) => void

// Browser chrome parked over the bottom of the page shrinks the visible area without
// changing the window height, and that gap is what decides whether the app pads for
// itself — never a per-browser table.
const GAP_THRESHOLD_PX = 10
const DEBOUNCE_MS = 120

function bottomChromeCoverWeb(listener: BottomChromeCoverListener): () => void {
  let timeout: ReturnType<typeof setTimeout> | undefined

  function measure() {
    const viewport = window.visualViewport

    if (!viewport) return

    const chrome_gap = window.innerHeight - (viewport.height + viewport.offsetTop)
    listener(chrome_gap > GAP_THRESHOLD_PX)
  }

  function update() {
    clearTimeout(timeout)
    timeout = setTimeout(measure, DEBOUNCE_MS)
  }

  window.visualViewport?.addEventListener('resize', update)
  window.visualViewport?.addEventListener('scroll', update)
  measure()

  return () => {
    window.visualViewport?.removeEventListener('resize', update)
    window.visualViewport?.removeEventListener('scroll', update)
    clearTimeout(timeout)
  }
}

function bottomChromeCoverApp(listener: BottomChromeCoverListener): () => void {
  listener(false)
  return () => {}
}

export const bottomChromeCover: (listener: BottomChromeCoverListener) => () => void =
  Capacitor.isNativePlatform() ? bottomChromeCoverApp : bottomChromeCoverWeb
