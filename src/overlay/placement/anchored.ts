import {
  computed,
  inject,
  provide,
  shallowRef,
  watch,
  type ComputedRef,
  type InjectionKey,
  type Ref
} from 'vue'
import {
  arrow,
  autoUpdate,
  flip,
  hide,
  offset,
  shift,
  size,
  useFloating,
  type Middleware,
  type Placement,
  type VirtualElement
} from '@floating-ui/vue'
import type { Anchor, AnchoredPlacement } from '../types'

export type AnchoredSide = 'top' | 'right' | 'bottom' | 'left'

export type AnchoredLook = {
  arrow_el: HTMLElement | null
  arrow_reach: number
  arrow_size: number
  pop: boolean
  fade_ms: number
}

export type AnchoredFrame = {
  palette: ComputedRef<string | undefined>
  side: ComputedRef<AnchoredSide>
  arrow_at: ComputedRef<{ x?: number; y?: number } | undefined>
  registerLook: (source: () => AnchoredLook) => void
}

const ANCHORED_FRAME_KEY: InjectionKey<AnchoredFrame> = Symbol('anchored-frame')

const DEFAULT_SIDE: Placement = 'top'
const DEFAULT_GAP = 14
const DEFAULT_PADDING = 24
const DEFAULT_FALLBACKS: Placement[] = ['right', 'left', 'top', 'bottom']
const ARROW_PADDING = 16

const DEFAULT_LOOK: AnchoredLook = Object.freeze({
  arrow_el: null,
  arrow_reach: 0,
  arrow_size: 0,
  pop: false,
  fade_ms: 100
})

function toReference(anchor: Anchor | undefined): HTMLElement | VirtualElement | undefined {
  if (!anchor) return undefined
  if (anchor instanceof DOMRect) return { getBoundingClientRect: () => anchor }

  return anchor
}

function sizeMiddleware(placement: AnchoredPlacement): Middleware[] {
  if (!placement.match_reference_width && !placement.fit_viewport) return []

  return [
    size({
      padding: placement.padding ?? DEFAULT_PADDING,
      apply({ rects, elements, availableHeight }) {
        if (placement.match_reference_width) {
          elements.floating.style.minWidth = `${rects.reference.width}px`
        }

        if (placement.fit_viewport) {
          const available_height = Math.max(0, availableHeight)

          elements.floating.style.setProperty('--popover-available-height', `${available_height}px`)
        }
      }
    })
  ]
}

function resolveSide(placement: () => AnchoredPlacement | undefined): Placement {
  const side = placement()?.side

  if (typeof side === 'function') return side()

  return side ?? DEFAULT_SIDE
}

function transformOrigin(
  side: AnchoredSide,
  look: AnchoredLook,
  at: { x?: number; y?: number } | undefined
): string {
  const reach = `${look.arrow_reach}px`
  const half = look.arrow_size

  if (look.arrow_el && at) {
    const along_x = `${(at.x ?? 0) + half}px`
    const along_y = `${(at.y ?? 0) + half}px`

    if (side === 'right') return `-${reach} ${along_y}`
    if (side === 'left') return `calc(100% + ${reach}) ${along_y}`
    if (side === 'bottom') return `${along_x} -${reach}`

    return `${along_x} calc(100% + ${reach})`
  }

  return {
    right: 'left center',
    left: 'right center',
    bottom: 'center top',
    top: 'center bottom'
  }[side]
}

function anchoredMiddleware(
  options: AnchoredPlacement,
  look: ComputedRef<AnchoredLook>,
  arrow_el: ComputedRef<HTMLElement | null>
): Middleware[] {
  const padding = options.padding ?? DEFAULT_PADDING
  const gap = options.gap ?? DEFAULT_GAP

  return [
    offset(() => look.value.arrow_reach + gap),
    shift({ padding }),
    flip({
      fallbackPlacements: options.fallback_placements ?? DEFAULT_FALLBACKS,
      crossAxis: options.flip_cross_axis ?? true
    }),
    ...sizeMiddleware(options),
    arrow({ element: arrow_el, padding: ARROW_PADDING }),
    hide()
  ]
}

function paletteOf(anchor: Anchor | undefined): string | undefined {
  if (!(anchor instanceof HTMLElement)) return undefined

  return anchor.closest<HTMLElement>('[data-palette]')?.dataset.palette
}

export function useAnchoredPlacement(
  placement: () => AnchoredPlacement | undefined,
  floating: Readonly<Ref<HTMLElement | null>>,
  active: () => boolean
) {
  const look_source = shallowRef<() => AnchoredLook>(() => DEFAULT_LOOK)
  const look = computed(() => look_source.value())
  const arrow_el = computed(() => look.value.arrow_el)

  const reference = computed(() => {
    if (!active()) return undefined

    const anchor = placement()?.anchor()

    return toReference(anchor)
  })

  const middleware = computed<Middleware[]>(() => {
    const options = placement()

    if (!options) return []

    return anchoredMiddleware(options, look, arrow_el)
  })

  const floating_el = computed(() => (active() ? floating.value : null))

  const {
    placement: resolved_side,
    middlewareData,
    floatingStyles,
    isPositioned
  } = useFloating(reference, floating_el, {
    placement: () => resolveSide(placement),
    strategy: 'fixed',
    transform: false,
    whileElementsMounted: autoUpdate,
    middleware
  })

  const side = computed(() => resolved_side.value.split('-')[0] as AnchoredSide)
  const arrow_at = computed(() => middlewareData.value.arrow)
  const hidden = computed(() => !!middlewareData.value.hide?.referenceHidden)

  const origin = computed(() => transformOrigin(side.value, look.value, arrow_at.value))

  const style = computed(() => ({
    ...floatingStyles.value,
    transformOrigin: origin.value,
    visibility: hidden.value ? ('hidden' as const) : undefined
  }))

  const palette = computed(() => paletteOf(placement()?.anchor()))

  const frame: AnchoredFrame = {
    palette,
    side,
    arrow_at,
    registerLook: (source) => (look_source.value = source)
  }

  provide(ANCHORED_FRAME_KEY, frame)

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

  return { style, look, placed }
}

export function useAnchoredFrame(): AnchoredFrame | undefined {
  return inject(ANCHORED_FRAME_KEY, undefined)
}
