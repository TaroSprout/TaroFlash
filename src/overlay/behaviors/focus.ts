import { onScopeDispose, watch } from 'vue'
import { focusContentArea } from '@/layout-context/content-focus'
import { useOverlayStore } from '../stack'
import type { Layer } from '../types'

type SurfaceSnapshot = { layer: Layer; surface: HTMLElement | undefined }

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

export function useLayerFocus() {
  const store = useOverlayStore()

  const surfaces = new Map<string, HTMLElement>()
  const observers = new Map<string, { observer: MutationObserver; surface: HTMLElement }>()
  const held_focus = new WeakMap<HTMLElement, HTMLElement>()

  function focusIsLost(surface: HTMLElement | undefined): boolean {
    const active = document.activeElement

    if (!active || active === document.body || !active.isConnected) return true

    return !!surface && surface.contains(active)
  }

  function returnFocus(layer: Layer, surface: HTMLElement | undefined) {
    if (!focusIsLost(surface)) return

    const opener = layer.opener?.()

    if (isShowing(opener)) return focusWithin(opener)

    const host = store.find(layer.host)?.surface

    if (isShowing(host)) return focusWithin(host)

    focusContentArea()
  }

  function focusDroppedFrom(surface: HTMLElement): boolean {
    const held = held_focus.get(surface)
    const active = document.activeElement

    if (!held || held.isConnected) return false

    return !active || active === document.body || !active.isConnected
  }

  function reclaimFocus(surface: HTMLElement) {
    if (!isShowing(surface) || !focusDroppedFrom(surface)) return

    focusWithin(surface)
  }

  function holdFocus(e: FocusEvent) {
    const surface = e.currentTarget as HTMLElement
    held_focus.set(surface, e.target as HTMLElement)
  }

  function observeSurface(layer: Layer, surface: HTMLElement) {
    stopObserving(layer.id)

    const observer = new MutationObserver(() => reclaimFocus(surface))
    observer.observe(surface, { childList: true, subtree: true })
    surface.addEventListener('focusin', holdFocus)
    observers.set(layer.id, { observer, surface })
  }

  function stopObserving(layer_id: string) {
    const watched = observers.get(layer_id)

    if (!watched) return

    watched.observer.disconnect()
    watched.surface.removeEventListener('focusin', holdFocus)
    held_focus.delete(watched.surface)
    observers.delete(layer_id)
  }

  function takeFocus(layer: Layer, surface: HTMLElement) {
    const known = surfaces.get(layer.id)

    if (known !== surface) observeSurface(layer, surface)

    surfaces.set(layer.id, surface)

    if (surface.contains(document.activeElement)) return
    if (known) return reclaimFocus(surface)

    focusWithin(surface)
  }

  function releaseLayer(layer: Layer) {
    stopObserving(layer.id)
    returnFocus(layer, surfaces.get(layer.id))
    surfaces.delete(layer.id)
  }

  function snapshot(): SurfaceSnapshot[] {
    return store.layers.map((layer) => ({ layer, surface: layer.surface }))
  }

  function onSurfacesChange(current: SurfaceSnapshot[], previous: SurfaceSnapshot[] = []) {
    const current_ids = new Set(current.map(({ layer }) => layer.id))

    for (const { layer } of previous) {
      if (!current_ids.has(layer.id)) releaseLayer(layer)
    }

    for (const { layer, surface } of current) {
      if (surface) takeFocus(layer, surface)
    }
  }

  function onKeydown(e: KeyboardEvent) {
    if (e.key !== 'Tab') return

    const surface = store.top?.surface

    if (!isShowing(surface)) return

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
  onScopeDispose(() => {
    document.removeEventListener('keydown', onKeydown, true)
    for (const layer_id of observers.keys()) stopObserving(layer_id)
  })

  watch(snapshot, onSurfacesChange, { flush: 'post' })
}
