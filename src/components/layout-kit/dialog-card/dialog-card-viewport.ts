import { computed, inject, provide, type ComputedRef, type InjectionKey } from 'vue'
import { useSurfacePoint } from '@/components/overlay/overlay-surface/downgrade'
import type { DialogPoint } from '@/components/overlay/overlay-surface/props'

export type DialogCardViewport = 'mobile' | 'desktop'

export const dialogCardViewportKey: InjectionKey<ComputedRef<DialogCardViewport>> =
  Symbol('dialog-card.viewport')

export function provideDialogCardViewport(point: DialogPoint) {
  const is_mobile = useSurfacePoint(point)
  const viewport = computed<DialogCardViewport>(() => (is_mobile.value ? 'mobile' : 'desktop'))

  provide(dialogCardViewportKey, viewport)

  return viewport
}

/** Inject the viewport mode. Must run under a `dialog-card.vue` ancestor. */
export function useDialogCardViewport() {
  return inject(dialogCardViewportKey)!
}
