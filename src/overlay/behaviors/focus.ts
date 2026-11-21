import { onScopeDispose, watch } from 'vue'
import { focusContentArea } from '@/layout-context'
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

function focusIsLost(surface: HTMLElement | undefined): boolean {
  const active = document.activeElement

  if (!active || active === document.body || !active.isConnected) return true

  return !!surface && surface.contains(active)
}

function focusDroppedFrom(held_focus: WeakMap<HTMLElement, HTMLElement>, surface: HTMLElement) {
  const held = held_focus.get(surface)
  const active = document.activeElement

  if (!held || held.isConnected) return false

  return !active || active === document.body || !active.isConnected
}

function focusParkedOn(held_focus: WeakMap<HTMLElement, HTMLElement>, surface: HTMLElement) {
  if (held_focus.get(surface) !== surface) return false

  return document.activeElement === surface && !surface.matches(FOCUSABLE)
}

function trapTab(e: KeyboardEvent, surface: HTMLElement | undefined) {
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

function returnFocus(
  store: ReturnType<typeof useOverlayStore>,
  layer: Layer,
  surface: HTMLElement | undefined
) {
  if (!focusIsLost(surface)) return

  const opener = layer.opener?.()

  if (isShowing(opener)) return focusWithin(opener)

  const host = store.find(layer.host)?.surface

  if (isShowing(host)) return focusWithin(host)

  focusContentArea()
}

function reclaimFocus(held_focus: WeakMap<HTMLElement, HTMLElement>, surface: HTMLElement) {
  if (!isShowing(surface)) return
  if (focusDroppedFrom(held_focus, surface)) return focusWithin(surface)
  if (!focusParkedOn(held_focus, surface)) return

  focusables(surface)[0]?.focus({ preventScroll: true })
}

function createSurfaceObservers() {
  const observers = new Map<string, MutationObserver>()
  const held_focus = new WeakMap<HTMLElement, HTMLElement>()

  function holdFocus(e: FocusEvent) {
    const surface = e.currentTarget as HTMLElement
    held_focus.set(surface, e.target as HTMLElement)
  }

  function observeSurface(layer_id: string, surface: HTMLElement) {
    const observer = new MutationObserver(() => reclaimFocus(held_focus, surface))
    observer.observe(surface, { childList: true, subtree: true })
    surface.addEventListener('focusin', holdFocus)
    observers.set(layer_id, observer)
  }

  function stopObserving(layer_id: string, surface: HTMLElement | undefined) {
    observers.get(layer_id)?.disconnect()
    observers.delete(layer_id)

    if (!surface) return

    surface.removeEventListener('focusin', holdFocus)
    held_focus.delete(surface)
  }

  function disconnectAll() {
    for (const observer of observers.values()) observer.disconnect()

    observers.clear()
  }

  return { held_focus, observeSurface, stopObserving, disconnectAll }
}

export function useLayerFocus() {
  const store = useOverlayStore()

  const { held_focus, observeSurface, stopObserving, disconnectAll } = createSurfaceObservers()

  document.addEventListener('keydown', onKeydown, true)
  onScopeDispose(() => {
    document.removeEventListener('keydown', onKeydown, true)
    stopAll()
  })

  function takeFocus(layer: Layer, surface: HTMLElement, known: HTMLElement | undefined) {
    if (known !== surface) {
      stopObserving(layer.id, known)
      observeSurface(layer.id, surface)
    }

    if (surface.contains(document.activeElement)) return
    if (known) return reclaimFocus(held_focus, surface)

    focusWithin(surface)
  }

  function releaseLayer({ layer, surface }: SurfaceSnapshot) {
    stopObserving(layer.id, surface)
    returnFocus(store, layer, surface)
  }

  function snapshot(): SurfaceSnapshot[] {
    return store.layers.map((layer) => ({ layer, surface: layer.surface }))
  }

  function onSurfacesChange(current: SurfaceSnapshot[], previous: SurfaceSnapshot[] = []) {
    const current_layer_ids = current.map(({ layer }) => layer.id)
    const current_ids = new Set(current_layer_ids)
    const previous_entries = previous.map(({ layer, surface }) => [layer.id, surface] as const)
    const previous_surfaces = new Map(previous_entries)

    for (const gone of previous) {
      if (!current_ids.has(gone.layer.id)) releaseLayer(gone)
    }

    for (const { layer, surface } of current) {
      const known = previous_surfaces.get(layer.id)

      if (surface) takeFocus(layer, surface, known)
      else if (known) stopObserving(layer.id, known)
    }
  }

  function stopAll() {
    for (const { layer, surface } of snapshot()) stopObserving(layer.id, surface)
    disconnectAll()
  }

  function onKeydown(e: KeyboardEvent) {
    if (e.key !== 'Tab') return

    trapTab(e, store.top?.surface)
  }

  watch(snapshot, onSurfacesChange, { flush: 'post' })
}
