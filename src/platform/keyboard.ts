import { Capacitor } from '@capacitor/core'
import { Keyboard } from '@capacitor/keyboard'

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
export function hasEditableFocus(): boolean {
  const el = document.activeElement as HTMLElement | null

  if (!el) return false

  return el.isContentEditable || el.tagName === 'INPUT' || el.tagName === 'TEXTAREA'
}

function readViewport<T>(read: (viewport: VisualViewport) => T): T | undefined {
  const viewport = window.visualViewport

  return viewport ? read(viewport) : undefined
}

function onKeyboardWeb(listener: KeyboardListener): () => void {
  const coarse = window.matchMedia('(pointer: coarse)')
  let max_height = 0
  let timeout: ReturnType<typeof setTimeout> | undefined

  function settle(viewport: VisualViewport) {
    if (!coarse.matches) {
      max_height = viewport.height
      listener(false)
      return
    }

    max_height = Math.max(max_height, viewport.height)
    const is_open = max_height - viewport.height > THRESHOLD_PX && hasEditableFocus()
    listener(is_open)
  }

  function measure() {
    readViewport(settle)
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

function onKeyboardApp(listener: KeyboardListener): () => void {
  const root = document.documentElement
  const handles = [
    Keyboard.addListener('keyboardWillShow', ({ keyboardHeight }) => {
      // The app never resizes for the keyboard, so pb-keyboard (on the overlay surface, which glides with it) must read this to clear it.
      root.style.setProperty('--keyboard-height', `${keyboardHeight}px`)
      listener(true)
    }),
    Keyboard.addListener('keyboardWillHide', () => {
      root.style.setProperty('--keyboard-height', '0px')
      listener(false)
    })
  ]

  return () => {
    handles.forEach((handle) => void handle.then((h) => h.remove()))
    root.style.setProperty('--keyboard-height', '0px')
  }
}

export const onKeyboard: (listener: KeyboardListener) => () => void = Capacitor.isNativePlatform()
  ? onKeyboardApp
  : onKeyboardWeb

function insetBelow(viewport: VisualViewport): number {
  return Math.max(0, window.innerHeight - (viewport.offsetTop + viewport.height))
}

function keyboardInsetWeb(): number {
  return readViewport(insetBelow) ?? 0
}

function keyboardInsetApp(): number {
  const height = getComputedStyle(document.documentElement).getPropertyValue('--keyboard-height')

  return Number.parseFloat(height) || 0
}

export const keyboardInset: () => number = Capacitor.isNativePlatform()
  ? keyboardInsetApp
  : keyboardInsetWeb

export function onViewportResize(listener: () => void): () => void {
  const viewport = window.visualViewport
  const targets: EventTarget[] = viewport ? [window, viewport] : [window]

  for (const target of targets) target.addEventListener('resize', listener)

  return () => {
    for (const target of targets) target.removeEventListener('resize', listener)
  }
}
