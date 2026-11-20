import { computed, type ComputedRef, type InjectionKey, type Ref } from 'vue'
import { useViewportFits, type ResolvedPlacement } from '@/overlay'
import { useMatchMedia } from '@/platform/media-query'

export type WindowLayout = 'phone' | 'tablet' | 'desktop'

/** Current window layout, provided by paged-window for its pages to inject. */
export const windowLayoutKey: InjectionKey<ComputedRef<WindowLayout>> = Symbol('window-layout')

const SIDEBAR_POINTS = ['240', '256', '272'] as const

export type SidebarPoint = (typeof SIDEBAR_POINTS)[number]

type WindowLayoutOptions = {
  placement: Readonly<Ref<ResolvedPlacement>>
  sidebar_above: SidebarPoint
}

export function useWindowLayout({ placement, sidebar_above }: WindowLayoutOptions) {
  const fits_sidebar = useViewportFits(sidebar_above)
  const is_fine_pointer = useMatchMedia('fine')

  const layout_mode = computed<WindowLayout>(() => {
    if (placement.value === 'sheet') return 'phone'
    if (fits_sidebar.value && is_fine_pointer.value) return 'desktop'

    return 'tablet'
  })

  const window_px = computed(() => (layout_mode.value === 'tablet' ? '4.5rem' : '2rem'))

  return { layout_mode, window_px }
}
