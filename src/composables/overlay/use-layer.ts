import { computed, onScopeDispose, readonly, ref } from 'vue'
import type { Ref } from 'vue'
import { useOverlayStore, type CloseReason, type LayerVeto } from '@/stores/overlay-stack'
import uid from '@/utils/uid'

export type UseLayerOptions = {
  surface: Readonly<Ref<HTMLElement | null>>
  opener: () => HTMLElement | undefined
  closes_on: CloseReason[]
  passes_through?: (target: Element) => boolean
  veto?: LayerVeto
  onClose?: (reason: CloseReason) => void
}

export function useLayer(opts: UseLayerOptions) {
  const store = useOverlayStore()

  const id = ref<string | null>(null)

  const is_open = computed(() => id.value !== null)

  function onRemoved(layer_id: string, reason: CloseReason) {
    if (id.value !== layer_id) return

    id.value = null
    opts.onClose?.(reason)
  }

  function open() {
    if (id.value) return

    const layer_id = uid()
    id.value = layer_id

    const closes_on = new Set(opts.closes_on)

    store.register({
      id: layer_id,
      kind: 'light',
      opener: opts.opener,
      surface: () => opts.surface.value ?? undefined,
      closes_on,
      passes_through: opts.passes_through,
      veto: opts.veto,
      onClose: (reason) => onRemoved(layer_id, reason)
    })
  }

  function close(reason: CloseReason = 'close') {
    if (!id.value) return

    void store.requestClose(id.value, reason)
  }

  onScopeDispose(() => {
    if (id.value) store.remove(id.value, undefined, 'close')
  })

  return { is_open: readonly(is_open), open, close }
}
