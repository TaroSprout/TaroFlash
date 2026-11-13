import { onScopeDispose, watch } from 'vue'
import type { Layer } from '@/stores/overlay-stack'
import { useOverlayStore } from '@/stores/overlay-stack'

const FOCUSABLE = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[contenteditable="true"]',
  '[tabindex]:not([tabindex="-1"])'
].join(',')

function isShowing(el: HTMLElement | undefined): el is HTMLElement {
  return !!el && el.isConnected && el.getClientRects().length > 0
}

function focusables(root: HTMLElement): HTMLElement[] {
  const nodes = root.querySelectorAll<HTMLElement>(FOCUSABLE)
  const all = Array.from(nodes)
  return all.filter((el) => !el.closest('[inert]') && el.getClientRects().length > 0)
}

function focusWithin(root: HTMLElement) {
  if (root.matches(FOCUSABLE)) return root.focus({ preventScroll: true })

  const first = focusables(root)[0]

  if (first) return first.focus({ preventScroll: true })

  if (!root.hasAttribute('tabindex')) root.setAttribute('tabindex', '-1')
  root.focus({ preventScroll: true })
}

function focusMainContent() {
  document.querySelector<HTMLElement>('main')?.focus({ preventScroll: true })
}

export function useLayerFocus() {
  const store = useOverlayStore()

  const surfaces = new Map<string, HTMLElement>()

  function focusIsLost(surface: HTMLElement | undefined): boolean {
    const active = document.activeElement

    if (!active || active === document.body || !active.isConnected) return true

    return !!surface && surface.contains(active)
  }

  function returnFocus(layer: Layer, surface: HTMLElement | undefined) {
    if (!focusIsLost(surface)) return

    const opener = layer.opener?.()

    if (isShowing(opener)) return focusWithin(opener)

    const host = store.layers.find((candidate) => candidate.id === layer.host)?.surface()

    if (isShowing(host)) return focusWithin(host)

    focusMainContent()
  }

  function takeFocus(layer: Layer) {
    const surface = layer.surface()

    if (!surface) return

    surfaces.set(layer.id, surface)

    if (surface.contains(document.activeElement)) return

    focusWithin(surface)
  }

  function onLayersChange(current: Layer[], previous: Layer[] = []) {
    const current_layer_ids = current.map((layer) => layer.id)
    const current_ids = new Set(current_layer_ids)
    const previous_layer_ids = previous.map((layer) => layer.id)
    const previous_ids = new Set(previous_layer_ids)

    for (const layer of previous) {
      if (current_ids.has(layer.id)) continue

      returnFocus(layer, surfaces.get(layer.id))
      surfaces.delete(layer.id)
    }

    for (const layer of current) {
      if (!previous_ids.has(layer.id)) takeFocus(layer)
    }
  }

  function onKeydown(e: KeyboardEvent) {
    if (e.key !== 'Tab') return

    const surface = store.top?.surface()

    if (!surface) return

    const items = focusables(surface)

    if (items.length === 0) {
      e.preventDefault()
      return
    }

    const first = items[0]
    const last = items[items.length - 1]
    const active = document.activeElement
    const at_edge = e.shiftKey ? active === first : active === last

    if (surface.contains(active) && !at_edge) return

    e.preventDefault()
    const target = e.shiftKey ? last : first
    target.focus()
  }

  document.addEventListener('keydown', onKeydown, true)
  onScopeDispose(() => document.removeEventListener('keydown', onKeydown, true))

  watch(() => [...store.layers], onLayersChange, { flush: 'post' })
}
