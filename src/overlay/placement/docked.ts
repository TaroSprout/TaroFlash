import { computed, watch, type Ref } from 'vue'
import {
  autoUpdate,
  offset,
  shift,
  useFloating,
  type Middleware,
  type Placement
} from '@floating-ui/vue'
import { dockPopoverClearance, useDockGeometry, type DockPopoverClearance } from '@/layout-context'
import type { DockedPlacement, DockedSide } from '../types'

const SCREEN_EDGE = 24

const NO_CLEARANCE: DockPopoverClearance = Object.freeze({ beside: 0, above: 0 })

const FLOATING_SIDES: Record<DockedSide, Placement> = {
  left: 'left-end',
  above: 'top-end',
  over: 'bottom-end'
}

export const DOCKED_SURFACE_CLASS =
  'pointer-events-auto flex flex-col origin-bottom-right max-w-[calc(100vw-48px)] screen-fit-height'

function dockedMiddleware(side: DockedSide | undefined, beside: number): Middleware[] {
  if (side === 'over') return overMiddleware()

  const gap = side === 'left' ? beside : 0

  return [offset(gap), shift({ padding: SCREEN_EDGE })]
}

function overMiddleware(): Middleware[] {
  const cover = offset(({ rects }) => -rects.reference.height)

  return [cover, shift({ mainAxis: false, crossAxis: true })]
}

export function useDockedPlacement(
  placement: () => DockedPlacement | undefined,
  floating: Readonly<Ref<HTMLElement | null>>,
  active: () => boolean
) {
  const { geometry } = useDockGeometry()

  const side = computed(() => placement()?.side())

  const clearance = computed(() =>
    geometry.value ? dockPopoverClearance(geometry.value) : NO_CLEARANCE
  )

  const reference = computed(() => {
    if (!active() || !side.value) return undefined

    return placement()?.anchor()
  })

  const floating_el = computed(() => (active() ? floating.value : null))

  const middleware = computed(() => dockedMiddleware(side.value, clearance.value.beside))

  const { floatingStyles, isPositioned } = useFloating(reference, floating_el, {
    placement: () => FLOATING_SIDES[side.value ?? 'left'],
    strategy: 'fixed',
    transform: false,
    whileElementsMounted: autoUpdate,
    middleware
  })

  const style = computed(() => {
    const { position, left, top } = floatingStyles.value

    if (side.value !== 'above') return { position, left, top }

    const bottom = `${clearance.value.above}px`

    return { position, left, bottom, '--screen-fit-reserve': bottom }
  })

  function placed(): Promise<void> {
    if (isPositioned.value) return Promise.resolve()

    return new Promise<void>((resolve) => {
      const stop = watch(isPositioned, (now) => {
        if (!now) return

        stop()
        resolve()
      })
    })
  }

  return { side, style, placed }
}
