import { computed, type ComputedRef, type InjectionKey } from 'vue'
import { useViewportFits, type SpacingPoint } from '@/overlay'
import { useMatchMedia } from '@/platform/media-query'

export type WindowLayout = 'phone' | 'tablet' | 'desktop'

/** Current window layout, provided by paged-window for its pages to inject. */
export const windowLayoutKey: InjectionKey<ComputedRef<WindowLayout>> = Symbol('window-layout')

type WindowLayoutOptions = {
  phone_below: SpacingPoint
  sidebar_above: SpacingPoint
}

export function useWindowLayout({ phone_below, sidebar_above }: WindowLayoutOptions) {
  const fits_tablet = useViewportFits(phone_below)
  const fits_sidebar = useViewportFits(sidebar_above)
  const is_fine_pointer = useMatchMedia('fine')

  const layout_mode = computed<WindowLayout>(() => {
    if (!fits_tablet.value) return 'phone'
    if (fits_sidebar.value && is_fine_pointer.value) return 'desktop'

    return 'tablet'
  })

  const window_px = computed(() => (layout_mode.value === 'tablet' ? '4.5rem' : '2rem'))

  return { layout_mode, window_px }
}
