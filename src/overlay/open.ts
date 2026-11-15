import { markRaw } from 'vue'
import type { Component } from 'vue'
import { emitSfx } from '@/sfx/bus'
import uid from '@/utils/uid'
import { focusedOpener } from './opener'
import { useOverlayStore } from './stack'
import { DEFAULT_CLOSES_ON, type LayerOptions, type StackWeight } from './types'

export type OpenLayerOptions = Omit<LayerOptions, 'weight'> & {
  weight?: StackWeight
  props?: Record<string, unknown>
}

export type OpenOverlayResult<T> = {
  result: Promise<T>
  close: (outcome: T) => void
}

export function useOverlay() {
  const store = useOverlayStore()

  function open<T>(component: Component, opts: OpenLayerOptions = {}): OpenOverlayResult<T> {
    const id = uid()

    let settle!: (outcome: T) => void
    const result = new Promise<T>((resolve) => {
      settle = resolve
    })

    const raw_component = markRaw(component)

    const closes_on = new Set(opts.closes_on ?? DEFAULT_CLOSES_ON)

    store.add({
      id,
      weight: opts.weight ?? 'modal',
      placement: opts.placement ?? 'center',
      opener: opts.opener ?? focusedOpener(),
      closes_on,
      passes_through: opts.passes_through,
      veto: opts.veto,
      mount: {
        component: raw_component,
        props: opts.props ?? {},
        settle: settle as (outcome: unknown) => void
      }
    })

    if (opts.open_sfx) emitSfx(opts.open_sfx)
    if (opts.close_sfx) void result.then(() => emitSfx(opts.close_sfx!))

    return {
      result,
      close: (outcome: T) => store.remove(id, outcome)
    }
  }

  function closeAll() {
    store.closeAll()
  }

  return { open, closeAll }
}
