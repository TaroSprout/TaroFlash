import { reactive, watch } from 'vue'
import { recedeModal, restoreModal } from '@/utils/animations/modal'
import { useOverlayStore } from '../stack'
import type { Layer } from '../types'

function isDowngraded(el: HTMLElement): boolean {
  return getComputedStyle(el).getPropertyValue('--overlay-downgraded').trim() === '1'
}

const receded_set = new Set<string>()
const receded_ids = reactive(receded_set)

export function isReceded(id: string): boolean {
  return receded_ids.has(id)
}

export function useOverlayRecede() {
  const store = useOverlayStore()

  function recedeLayer(layer: Layer) {
    receded_ids.add(layer.id)

    if (layer.surface) {
      const downgraded = isDowngraded(layer.surface)
      recedeModal(layer.surface, downgraded)
    }
  }

  function restoreLayer(layer: Layer) {
    receded_ids.delete(layer.id)

    if (layer.surface) {
      const downgraded = isDowngraded(layer.surface)
      restoreModal(layer.surface, downgraded)
    }
  }

  function forgetGone() {
    const layer_ids = store.layers.map((layer) => layer.id)
    const ids = new Set(layer_ids)

    for (const id of receded_ids) {
      if (!ids.has(id)) receded_ids.delete(id)
    }
  }

  function syncReceded() {
    const top_id = store.top_modal?.id

    forgetGone()

    for (const layer of store.layers) {
      const should_be_receded = layer.weight === 'modal' && layer.id !== top_id

      if (should_be_receded && !receded_ids.has(layer.id)) recedeLayer(layer)
      else if (!should_be_receded && receded_ids.has(layer.id)) restoreLayer(layer)
    }
  }

  watch(() => store.layers.map((layer) => layer.id), syncReceded)
}
