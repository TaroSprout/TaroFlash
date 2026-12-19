import { defineStore } from 'pinia'
import { computed, markRaw, onScopeDispose, reactive, type ComputedRef } from 'vue'
import { sessionEvents } from '@/stores/session'
import type { CloseReason, Layer, LayerInit, LayerMount } from './types'

type OverlayStore = {
  layers: Layer[]
  mounted: ComputedRef<Layer[]>
  top: ComputedRef<Layer | undefined>
  top_modal: ComputedRef<Layer | undefined>
  add: (init: LayerInit) => Layer
  find: (id: string | undefined) => Layer | undefined
  setSurface: (id: string, el: HTMLElement | undefined) => void
  requestClose: (id: string, reason: CloseReason) => Promise<void>
  remove: (id: string, outcome?: unknown, reason?: CloseReason) => void
  closeAll: () => void
}

function acceptsReason(layer: Layer, reason: CloseReason): boolean {
  if (reason === 'displaced' && layer.weight === 'light') return true

  return layer.closes_on.has(reason)
}

function settle(layer: Layer, outcome: unknown, reason: CloseReason) {
  layer.mount?.settle(outcome)
  layer.onClose?.(reason)
}

let next_seq = 1

function findHost(layers: Layer[], init: LayerInit): string | undefined {
  const opener = init.opener?.()

  if (!opener) return undefined

  for (let i = layers.length - 1; i >= 0; i--) {
    const candidate = layers[i]

    if (candidate.weight === 'light' && candidate.surface?.contains(opener)) return candidate.id
  }

  return undefined
}

function hostChain(
  find: (id: string | undefined) => Layer | undefined,
  host_id: string | undefined
): Set<string> {
  const chain = new Set<string>()
  let current = find(host_id)

  while (current && !chain.has(current.id)) {
    chain.add(current.id)
    current = find(current.host)
  }

  return chain
}

function frozenMount(mount: LayerMount): LayerMount {
  const props = Object.freeze({ ...mount.props })

  return { ...mount, props: markRaw(props) }
}

function buildLayer(
  init: LayerInit,
  host: string | undefined,
  requestClose: (id: string, reason: CloseReason) => Promise<void>
): Layer {
  let markEntered!: () => void
  const entered = new Promise<void>((resolve) => {
    markEntered = resolve
  })

  const mount = init.mount && frozenMount(init.mount)

  return {
    ...init,
    mount,
    seq: next_seq++,
    host,
    entered,
    markEntered,
    requestClose: (reason) => void requestClose(init.id, reason)
  }
}

export const useOverlayStore = defineStore('overlay', (): OverlayStore => {
  const layers = reactive<Layer[]>([])

  const mounted = computed(() => layers.filter((layer) => !!layer.mount))
  const top = computed(() => layers.at(-1))
  const top_modal = computed(() => layers.filter((layer) => layer.weight === 'modal').at(-1))

  const removeSignedInHandler = sessionEvents.signedIn.on(closeAll)
  const removeResetHandler = sessionEvents.reset.on(closeAll)

  onScopeDispose(() => {
    removeSignedInHandler()
    removeResetHandler()
  })

  function find(id: string | undefined): Layer | undefined {
    if (!id) return undefined

    return layers.find((layer) => layer.id === id)
  }

  function displaceLightLayers(keep: Set<string>) {
    const displaced = layers.filter((layer) => layer.weight === 'light' && !keep.has(layer.id))

    for (const layer of displaced) void requestClose(layer.id, 'displaced')
  }

  function add(init: LayerInit): Layer {
    const host = init.weight === 'light' ? findHost(layers, init) : undefined
    const keep = init.weight === 'light' ? hostChain(find, host) : new Set<string>()

    displaceLightLayers(keep)

    const layer = buildLayer(init, host, requestClose)
    layers.push(layer)

    return layers[layers.length - 1]
  }

  function setSurface(id: string, el: HTMLElement | undefined) {
    const layer = find(id)

    if (layer) layer.surface = el ? markRaw(el) : undefined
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

    settle(layer, outcome, reason)
  }

  function closeAll() {
    const closing = layers.splice(0, layers.length)

    for (const layer of closing) settle(layer, undefined, 'close')
  }

  return {
    layers,
    mounted,
    top,
    top_modal,
    add,
    find,
    setSurface,
    requestClose,
    remove,
    closeAll
  }
})
