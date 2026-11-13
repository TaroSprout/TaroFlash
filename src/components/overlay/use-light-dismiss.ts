import { onScopeDispose, watchEffect } from 'vue'
import type { Layer } from '@/stores/overlay-stack'
import { useOverlayStore } from '@/stores/overlay-stack'

const PRESS_PARTS = ['pointerup', 'mousedown', 'mouseup', 'touchstart', 'touchend'] as const

function holds(el: HTMLElement | undefined, target: Node): boolean {
  return !!el && el.contains(target)
}

export function useLightDismiss() {
  const store = useOverlayStore()

  let pending: Layer[] = []
  let listening = false

  function letsThrough(layer: Layer, target: Element): boolean {
    if (holds(layer.surface(), target)) return true
    if (holds(layer.opener?.(), target)) return true

    return layer.passes_through?.(target) ?? false
  }

  function pressedOutside(target: Element): Layer[] {
    const outside: Layer[] = []

    for (let i = store.layers.length - 1; i >= 0; i--) {
      const layer = store.layers[i]

      if (layer.kind !== 'light' || letsThrough(layer, target)) break

      outside.push(layer)
    }

    return outside
  }

  function swallow(e: Event) {
    e.stopPropagation()
    e.stopImmediatePropagation()
  }

  function onPressStart(e: Event) {
    if (!(e.target instanceof Element)) return

    pending = pressedOutside(e.target)

    if (pending.length > 0) swallow(e)
  }

  function onPressPart(e: Event) {
    if (pending.length === 0) return

    if (e.type === 'mousedown') e.preventDefault()
    swallow(e)
  }

  function onPressCancel() {
    pending = []
  }

  function onClick(e: Event) {
    const closing = pending
    pending = []

    if (closing.length === 0) return

    e.preventDefault()
    swallow(e)

    for (const layer of closing) layer.requestClose('outside')
  }

  function closesOnScroll(layer: Layer, target: Node): boolean {
    if (layer.kind !== 'light' || !layer.closes_on.has('scroll')) return false

    return !holds(layer.surface(), target)
  }

  function onScroll(e: Event) {
    if (!(e.target instanceof Node)) return

    const target = e.target
    const closing = store.layers.filter((layer) => closesOnScroll(layer, target))

    for (const layer of closing) layer.requestClose('scroll')
  }

  function listen() {
    if (listening) return

    listening = true
    window.addEventListener('pointerdown', onPressStart, true)
    for (const type of PRESS_PARTS) window.addEventListener(type, onPressPart, true)
    window.addEventListener('pointercancel', onPressCancel, true)
    window.addEventListener('click', onClick, true)
    window.addEventListener('scroll', onScroll, { capture: true, passive: true })
  }

  function unlisten() {
    if (!listening) return

    listening = false
    pending = []
    window.removeEventListener('pointerdown', onPressStart, true)
    for (const type of PRESS_PARTS) window.removeEventListener(type, onPressPart, true)
    window.removeEventListener('pointercancel', onPressCancel, true)
    window.removeEventListener('click', onClick, true)
    window.removeEventListener('scroll', onScroll, true)
  }

  onScopeDispose(unlisten)

  watchEffect(() => {
    const has_light = store.layers.some((layer) => layer.kind === 'light')

    if (has_light) listen()
    else unlisten()
  })
}
