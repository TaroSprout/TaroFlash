import { inject, provide, type InjectionKey, type Ref } from 'vue'
import type { CloseReason, LayerVeto, PlacementOption, ResolvedPlacement } from './types'

export type LayerContext = {
  placement: Readonly<Ref<ResolvedPlacement>>
  placement_option: Readonly<Ref<PlacementOption>>
  entered: Promise<void>
  close: (outcome?: unknown) => void
  dismiss: (reason?: CloseReason) => void
  onCloseRequest: (fn: LayerVeto) => void
}

export const LAYER_CONTEXT_KEY: InjectionKey<LayerContext> = Symbol('layer-context')

export function provideLayerContext(context: LayerContext): LayerContext {
  provide(LAYER_CONTEXT_KEY, context)

  return context
}

export function useLayerContext(): LayerContext {
  const context = inject(LAYER_CONTEXT_KEY)

  if (!context) throw new Error('useLayerContext must be called inside an overlay layer')

  return context
}
