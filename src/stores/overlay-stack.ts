import { defineStore } from 'pinia'
import { computed, markRaw, reactive } from 'vue'
import type { Component, ComputedRef } from 'vue'

export type OverlayPresentation = 'dialog' | 'popup'

export type LayerKind = 'modal' | 'light'

export type CloseReason = 'outside' | 'scroll' | 'esc' | 'opener' | 'pick' | 'close' | 'displaced'

export type LayerVeto = (reason: CloseReason) => boolean | Promise<boolean>

export type Layer = {
  id: string
  kind: LayerKind
  host?: string
  opener?: () => HTMLElement | undefined
  surface: () => HTMLElement | undefined
  closes_on: ReadonlySet<CloseReason>
  passes_through?: (target: Element) => boolean
  veto?: LayerVeto
  requestClose: (reason: CloseReason) => void
  onClose?: (reason: CloseReason) => void
}

export type LayerInit = Omit<Layer, 'host' | 'requestClose'>

export type OverlayEntry = Layer & {
  component: Component // markRaw'd by the opener before it reaches the store
  props: Record<string, unknown> // opaque to the mechanism (includes sheet_at etc.)
  presentation: OverlayPresentation
  settle: (outcome: unknown) => void
  markEntered: () => void
}

export type OverlayEntryInit = Omit<OverlayEntry, 'host' | 'requestClose'>

// Explicit return type keeps vue-tsc from inlining non-portable dep-internal
// types (Component pulls in @vue/shared etc.) into the store's inferred type — TS2742.
type OverlayStore = {
  layers: Layer[]
  entries: ComputedRef<OverlayEntry[]>
  top: ComputedRef<Layer | undefined>
  top_modal: ComputedRef<Layer | undefined>
  push: (entry: OverlayEntryInit) => void
  register: (layer: LayerInit) => void
  requestClose: (id: string, reason: CloseReason) => Promise<void>
  remove: (id: string, outcome?: unknown, reason?: CloseReason) => void
  closeAll: () => void
}

function isEntry(layer: Layer): layer is OverlayEntry {
  return 'component' in layer
}

function acceptsReason(layer: Layer, reason: CloseReason): boolean {
  if (reason === 'displaced' && layer.kind === 'light') return true

  return layer.closes_on.has(reason)
}

/**
 * The overlay stack — the ONLY state the overlay mechanism owns. Holds the
 * ordered list of open entries and the primitive push/remove/closeAll actions.
 * No promises, matchMedia, sfx, or side-Maps live here; the opener
 * (`use-overlay`), context, and host layer those on top.
 */
export const useOverlayStore = defineStore('overlay', (): OverlayStore => {
  const layers = reactive<Layer[]>([])

  const entries = computed(() => layers.filter(isEntry))
  const top = computed(() => layers.at(-1))
  const top_modal = computed(() => layers.filter((layer) => layer.kind === 'modal').at(-1))

  function find(id: string | undefined): Layer | undefined {
    if (!id) return undefined

    return layers.find((layer) => layer.id === id)
  }

  function findHost(layer: LayerInit): string | undefined {
    const opener = layer.opener?.()

    if (!opener) return undefined

    for (let i = layers.length - 1; i >= 0; i--) {
      const candidate = layers[i]
      if (candidate.kind === 'light' && candidate.surface()?.contains(opener)) return candidate.id
    }

    return undefined
  }

  function hostChain(host_id: string | undefined): Set<string> {
    const chain = new Set<string>()
    let current = find(host_id)

    while (current && !chain.has(current.id)) {
      chain.add(current.id)
      current = find(current.host)
    }

    return chain
  }

  function displaceLightLayers(keep: Set<string>) {
    const displaced = layers.filter((layer) => layer.kind === 'light' && !keep.has(layer.id))

    for (const layer of displaced) void requestClose(layer.id, 'displaced')
  }

  function add(init: LayerInit) {
    const host = init.kind === 'light' ? findHost(init) : undefined
    const keep = init.kind === 'light' ? hostChain(host) : new Set<string>()

    displaceLightLayers(keep)

    layers.push({ ...init, host, requestClose: (reason) => void requestClose(init.id, reason) })
  }

  function push(entry: OverlayEntryInit) {
    entry.props = markRaw(entry.props)
    add(entry)
  }

  function register(layer: LayerInit) {
    add(layer)
  }

  async function requestClose(id: string, reason: CloseReason) {
    const layer = find(id)

    if (!layer || !acceptsReason(layer, reason)) return

    const allowed = (await layer.veto?.(reason)) ?? true

    if (allowed) remove(id, undefined, reason)
  }

  function remove(id: string, outcome?: unknown, reason: CloseReason = 'close') {
    const index = layers.findIndex((layer) => layer.id === id)

    if (index === -1) return

    const [layer] = layers.splice(index, 1)

    if (isEntry(layer)) layer.settle(outcome)
    layer.onClose?.(reason)
  }

  function closeAll() {
    const closing = layers.splice(0, layers.length)

    for (const layer of closing) {
      if (isEntry(layer)) layer.settle(undefined)
      layer.onClose?.('close')
    }
  }

  return { layers, entries, top, top_modal, push, register, requestClose, remove, closeAll }
})
