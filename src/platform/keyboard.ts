import { Capacitor } from '@capacitor/core'

export type KeyboardListener = (is_open: boolean) => void

// Px the viewport must shrink below its high-water mark to count as "open".
const THRESHOLD_PX = 100
// Coalesces the burst of resize events a keyboard transition (or predictive
// text bar toggling) fires, so the flag settles once instead of flickering.
const DEBOUNCE_MS = 120

/**
 * Mobile Chrome's URL bar shrinks the viewport exactly the way a keyboard does,
 * so a shrink only counts when something typeable holds focus.
 */
function hasEditableFocus(): boolean {
  const el = document.activeElement as HTMLElement | null
  if (!el) return false
  return el.isContentEditable || el.tagName === 'INPUT' || el.tagName === 'TEXTAREA'
}

function onKeyboardWeb(listener: KeyboardListener): () => void {
  const coarse = window.matchMedia('(pointer: coarse)')
  let max_height = 0
  let timeout: ReturnType<typeof setTimeout> | undefined

  function measure() {
    const viewport = window.visualViewport
    if (!viewport) return

    if (!coarse.matches) {
      max_height = viewport.height
      listener(false)
      return
    }

    max_height = Math.max(max_height, viewport.height)
    listener(max_height - viewport.height > THRESHOLD_PX && hasEditableFocus())
  }

  function update() {
    clearTimeout(timeout)
    timeout = setTimeout(measure, DEBOUNCE_MS)
  }

  window.visualViewport?.addEventListener('resize', update)
  coarse.addEventListener('change', measure)
  measure()

  return () => {
    window.visualViewport?.removeEventListener('resize', update)
    coarse.removeEventListener('change', measure)
    clearTimeout(timeout)
  }
}

const onKeyboardApp = onKeyboardWeb

export const onKeyboard: (listener: KeyboardListener) => () => void = Capacitor.isNativePlatform()
  ? onKeyboardApp
  : onKeyboardWeb
