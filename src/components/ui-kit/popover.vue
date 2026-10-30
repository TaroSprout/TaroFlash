<script setup lang="ts">
import { computed, useTemplateRef, onUnmounted, watch } from 'vue'
import {
  useFloating,
  shift,
  flip,
  autoUpdate,
  arrow,
  offset,
  hide,
  size,
  type Placement,
  type Strategy,
  type Padding,
  type VirtualElement
} from '@floating-ui/vue'
import uid from '@/utils/uid'
import { motion } from '@/utils/motion/driver'

type PopoverProps = {
  mode?: 'click' | 'hover'
  open?: boolean
  position?: Placement
  gap?: number
  strategy?: Strategy
  transition_duration?: number
  clip_margin?: Padding
  padding?: Padding
  fallback_placements?: Placement[]
  // `true` casts a soft drop shadow; 'bevel-sm' draws the app's bevel (outline and
  // offset shadow). Either is drawn round the panel and the arrow as one shape.
  shadow?: boolean | 'bevel-sm'
  // The station the popover paints in, so a bevel and the panel read its colours.
  station?: string
  use_arrow?: boolean
  // Half the side of the arrow's box, in px; the box is centred on the panel's edge.
  arrow_size?: number
  // 'triangle' (the default) is a slim pointer, flat where it meets the panel and
  // outlined on both slopes; 'diamond' is the older turned rounded square.
  arrow_shape?: 'diamond' | 'triangle'
  // Opening grows the popover in from its anchor's side as it fades; off, it only fades.
  pop?: boolean
  clip?: boolean
  anchor_rect?: DOMRect | null
  anchor_el?: HTMLElement | null
  teleport?: boolean
  match_reference_width?: boolean
  // Publish the room left in the viewport as `--popover-available-height`, so a
  // panel taller than the space can cap itself and scroll instead of overflowing.
  fit_viewport?: boolean
  // Off, a side placement that is too tall for the viewport slides along it
  // (shift) instead of flipping to another side.
  flip_cross_axis?: boolean
}

const {
  mode = 'click',
  open = false,
  position = 'top',
  gap = 14,
  strategy = 'fixed',
  transition_duration = 100,
  clip_margin = 0,
  padding = 24,
  fallback_placements = ['right', 'left', 'top', 'bottom'],
  shadow = false,
  station,
  use_arrow = true,
  arrow_size = 10,
  arrow_shape = 'triangle',
  pop = true,
  clip = true,
  anchor_rect = null,
  anchor_el = null,
  teleport = false,
  match_reference_width = false,
  fit_viewport = false,
  flip_cross_axis = true
} = defineProps<PopoverProps>()

const emit = defineEmits<{
  (e: 'close'): void
}>()

const triggerRef = useTemplateRef('triggerRef')
const popoverRef = useTemplateRef('popoverRef')
const arrowRef = useTemplateRef('arrowRef')
const id = uid()

// Anchor against a selection rect (virtual element) when one is provided —
// text-selection popovers have no DOM trigger to wrap. Falls back to the
// wrapped trigger element otherwise.
const reference = computed(() =>
  anchor_rect ? ({ getBoundingClientRect: () => anchor_rect } as VirtualElement) : triggerRef.value
)

const { placement, middlewareData, floatingStyles, isPositioned } = useFloating(
  reference,
  popoverRef,
  {
    placement: position,
    strategy: strategy,
    // Placed by left/top, not an inline transform: the pop's `scale` would scale
    // that translate too, drifting the popover in from the page's corner.
    transform: false,
    whileElementsMounted: autoUpdate,
    middleware: [
      offset(() => (use_arrow ? arrow_reach.value + gap : gap)),
      shift({ padding }),
      flip({
        fallbackPlacements: fallback_placements,
        crossAxis: flip_cross_axis
      }),
      // Floor the floating element at the reference's width; its own content can
      // still push it wider.
      ...(match_reference_width || fit_viewport
        ? [
            size({
              padding,
              apply({ rects, elements, availableHeight }) {
                if (match_reference_width) {
                  elements.floating.style.minWidth = `${rects.reference.width}px`
                }
                if (fit_viewport) {
                  elements.floating.style.setProperty(
                    '--popover-available-height',
                    `${Math.max(0, availableHeight)}px`
                  )
                }
              }
            })
          ]
        : []),
      // Padding keeps the arrow off the panel's rounded corners.
      ...(use_arrow ? [arrow({ element: arrowRef, padding: 16 })] : []),
      ...(clip ? [hide({ padding: clip_margin })] : [])
    ]
  }
)

onUnmounted(() => {
  if (mode === 'click') {
    document.removeEventListener('click', onPageClick, true)
  }
})

const side = computed(() => placement.value.split('-')[0] as 'top' | 'right' | 'bottom' | 'left')

// How far the arrow's tip reaches past the panel's edge. The arrow's box is centred on
// the edge, so a turned square reaches half its diagonal; the triangle reaches its box's half.
const arrow_reach = computed(() =>
  arrow_shape === 'diamond' ? arrow_size * Math.SQRT2 : arrow_size
)

// The triangle, drawn pointing up in its box (the panel's edge across the middle), its
// tip rounded; `fill` closes it along the edge, `edge` strokes only the two slopes.
const triangle = computed(() => {
  const a = arrow_size
  const half = a * 0.8
  const t = 0.2
  const base = a + 1
  const left = `${a - half},${base}`
  const right = `${a + half},${base}`
  const near_left = `${a - half * t},${a * t}`
  const near_right = `${a + half * t},${a * t}`
  const slopes = `M ${left} L ${near_left} Q ${a},0 ${near_right} L ${right}`
  return { fill: `${slopes} Z`, edge: slopes }
})

const ARROW_TURN = { bottom: 0, left: 90, top: 180, right: -90 } as const

// Teleporting to <body> severs DOM inheritance, so restate the trigger's
// resolved palette on the teleported node; the in-place path inherits it.
const inherited_context = computed(() => {
  if (!teleport || !open) return {}

  const trigger = triggerRef.value

  if (!trigger) return {}

  return { 'data-palette': trigger.closest<HTMLElement>('[data-palette]')?.dataset.palette }
})

const staticSideMap = { top: 'bottom', right: 'left', bottom: 'top', left: 'right' } as const

const arrowStyle = computed(() => {
  const { x, y } = middlewareData.value.arrow ?? {}
  const staticSide = staticSideMap[side.value]

  return {
    position: 'absolute' as const,
    left: x != null ? `${x}px` : '',
    top: y != null ? `${y}px` : '',
    right: '',
    bottom: '',
    width: `${arrow_size * 2}px`,
    height: `${arrow_size * 2}px`,
    [staticSide]: `-${arrow_size}px`
  }
})

// Opacity crossfade on the driver, timed by the caller's `transition_duration`
// (0 for an instant swap). `power2.inOut` matches the old `ease-in-out`.
function fade(from: number, to: number) {
  return motion((el, ctx) => {
    ctx.tl.fromTo(
      el,
      { opacity: from },
      { opacity: to, duration: transition_duration / 1000, ease: 'power2.inOut' }
    )
  })
}

const POP_IN_S = 0.18
const POP_FROM = 0.9

// The point the popover grows out of: its arrow's tip once placed, else the middle
// of the edge facing its anchor. Bound as a style so it follows a flip.
const pop_origin = computed(() => {
  const arrow_at = middlewareData.value.arrow
  const reach = `${arrow_reach.value}px`

  if (use_arrow && arrow_at) {
    const along_x = `${(arrow_at.x ?? 0) + arrow_size}px`
    const along_y = `${(arrow_at.y ?? 0) + arrow_size}px`

    if (side.value === 'right') return `-${reach} ${along_y}`
    if (side.value === 'left') return `calc(100% + ${reach}) ${along_y}`
    if (side.value === 'bottom') return `${along_x} -${reach}`

    return `${along_x} calc(100% + ${reach})`
  }

  return { right: 'left center', left: 'right center', bottom: 'center top', top: 'center bottom' }[
    side.value
  ]
})

const popover_style = computed(() => ({
  ...floatingStyles.value,
  transformOrigin: pop_origin.value
}))

// Resolves once floating-ui has placed the popover, so the grow starts where it lands.
function placed() {
  if (isPositioned.value) return Promise.resolve()

  return new Promise<void>((resolve) => {
    const stop = watch(isPositioned, (now) => {
      if (!now) return

      stop()
      resolve()
    })
  })
}

// Grows out of its pivot through the `scale` property, read from `--popover-pop`.
function popIn() {
  return motion((el, ctx) => {
    el.style.scale = 'var(--popover-pop, 1)'
    ctx.tl.fromTo(
      el,
      { opacity: 0 },
      { opacity: 1, duration: POP_IN_S * 0.6, ease: 'power1.out' },
      0
    )
    ctx.tl.fromTo(
      el,
      { '--popover-pop': POP_FROM },
      { '--popover-pop': 1, duration: POP_IN_S, ease: 'back.out(1.6)' },
      0
    )
  })
}

function onEnter(el: Element, done: () => void) {
  // Every popover pops unless it opts out; `transition_duration` only times the fade.
  if (!pop) {
    void fade(0, 1)(el as HTMLElement).done.then(done)
    return
  }

  ;(el as HTMLElement).style.opacity = '0'
  void placed()
    .then(() => popIn()(el as HTMLElement).done)
    .then(done)
}

const POP_OUT_S = 0.12
const POP_OUT_TO = 0.94

// Shrinks back into its pivot as it fades, quicker than it opened.
function popOut() {
  return motion((el, ctx) => {
    el.style.scale = 'var(--popover-pop, 1)'
    ctx.tl.to(el, {
      opacity: 0,
      '--popover-pop': POP_OUT_TO,
      duration: POP_OUT_S,
      ease: 'power2.in'
    })
  })
}

function onLeave(el: Element, done: () => void) {
  const run = pop ? popOut() : fade(1, 0)
  void run(el as HTMLElement).done.then(done)
}

// Only the watcher below disarms, on the edge back out of `open`. Disarming here
// instead would strand a caller that answers `close` by reopening on another
// anchor in the same tick: the prop never leaves `open`, so no edge ever re-arms
// the listener and the popover becomes undismissable.
function onPageClick(e: Event): void {
  const target = e.target as HTMLElement

  if (target.closest(`[data-id="${id}"]`)) return
  // An external anchor's own click decides open or closed; counting it as outside flashes the popover.
  if (anchor_el?.contains(target)) return

  emit('close')
}

watch(
  () => open,
  (new_open, prev_open) => {
    if (new_open && !prev_open) {
      document.addEventListener('click', onPageClick, true)
    } else if (!new_open && prev_open) {
      document.removeEventListener('click', onPageClick, true)
    }
  }
)
</script>

<template>
  <div
    data-testid="ui-kit-popover-container"
    :data-id="id"
    ref="triggerRef"
    class="ui-kit-popover-container"
    :class="[`ui-kit-popover-container--${mode}`, { 'ui-kit-popover-container--open': open }]"
  >
    <slot name="trigger"></slot>

    <Teleport to="body" :disabled="!teleport">
      <Transition :css="false" @enter="onEnter" @leave="onLeave">
        <div
          v-if="open || mode === 'hover'"
          v-show="!middlewareData.hide?.referenceHidden"
          ref="popoverRef"
          :data-id="id"
          data-testid="ui-kit-popover"
          v-bind="inherited_context"
          :data-station="station"
          class="ui-kit-popover"
          :class="[
            `ui-kit-popover--${side}`,
            {
              'ui-kit-popover--shadow': shadow === true,
              'bevel-drop-sm': shadow === 'bevel-sm',
              'ui-kit-popover--open': open,
              'ui-kit-popover--teleported': teleport
            }
          ]"
          :style="popover_style"
        >
          <span data-testid="ui-kit-popover__bridge" class="ui-kit-popover__bridge"></span>
          <slot></slot>
          <div
            v-if="use_arrow"
            ref="arrowRef"
            data-testid="ui-kit-popover__arrow"
            class="ui-kit-popover__arrow"
            :style="arrowStyle"
          >
            <slot name="arrow" :side="side">
              <svg
                v-if="arrow_shape === 'triangle'"
                class="ui-kit-popover__arrow-triangle"
                :viewBox="`0 0 ${arrow_size * 2} ${arrow_size * 2}`"
                :style="{ rotate: `${ARROW_TURN[side]}deg` }"
                aria-hidden="true"
              >
                <path :d="triangle.fill" class="ui-kit-popover__arrow-fill" />
                <path :d="triangle.edge" class="ui-kit-popover__arrow-edge" />
              </svg>
              <div v-else class="ui-kit-popover__arrow-default" />
            </slot>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<style>
.ui-kit-popover {
  display: none;
  position: relative;
  z-index: 60;
  border-radius: var(--radius-7);
  pointer-events: auto;
}

.ui-kit-popover-container--click.ui-kit-popover-container--open .ui-kit-popover,
.ui-kit-popover-container--hover:hover .ui-kit-popover,
.ui-kit-popover-container--hover .ui-kit-popover:hover,
.ui-kit-popover--open {
  display: block;
}

/* In place, z-60 competes inside whatever ancestor owns the stacking context.
   Teleporting to <body> takes the popover out of that ancestor entirely, so it
   is compared against the body-level overlay sections in index.html instead —
   and a popover opened from inside a modal lands under the modal container
   (z-100) that its own trigger lives in. On the body it joins that same layer:
   appended after the static sections, it paints above the modal, while the
   notice panel (z-101) and tooltips (z-102) still win over it. */
.ui-kit-popover--teleported {
  z-index: 100;
}

/* This box is a transparent positioning wrapper — the background and the corner
   radius that a shadow has to trace both live on the slotted panel, whose radius
   is the caller's choice and is not `--radius-7`. So the shadow is a
   `drop-shadow`, which follows the alpha shape of whatever the slot actually
   paints, rather than a `box-shadow` tracing this wrapper's own rectangle. It
   covers the arrow in the same pass — the arrow pokes out past the panel's edge
   and is part of that silhouette, so it needs no rule of its own.
   A panel that already casts its own shadow (`bevel-drop-*`) must not also ask
   for `shadow`: the two compound into one shadow at twice the offset. Ask for
   `shadow="bevel-sm"` instead, and the bevel traces the panel and arrow as one. */
.ui-kit-popover--shadow {
  filter: drop-shadow(var(--drop-shadow-sm));
}

.ui-kit-popover__arrow {
  width: 20px;
  height: 20px;
  z-index: -10;
}

.ui-kit-popover__arrow-triangle {
  display: block;
  width: 100%;
  height: 100%;
  overflow: visible;
}

.ui-kit-popover__arrow-fill {
  fill: var(--popover-arrow-color, var(--color-surface));
}

.ui-kit-popover__arrow-edge {
  fill: none;
  stroke: var(--color-well);
  stroke-width: 1px;
  vector-effect: non-scaling-stroke;
}

.ui-kit-popover__arrow-default {
  width: 100%;
  height: 100%;
  background-color: var(--popover-arrow-color, var(--color-surface));
  border-radius: var(--radius-1);
  rotate: 45deg;
}

.ui-kit-popover__bridge {
  position: absolute;
  inset: 0;
}

.ui-kit-popover--top .ui-kit-popover__bridge {
  top: 100%;
  bottom: calc(var(--popover-gap) * -1);
}

.ui-kit-popover--bottom .ui-kit-popover__bridge {
  top: calc(var(--popover-gap) * -1);
  bottom: 100%;
}

.ui-kit-popover--left .ui-kit-popover__bridge {
  right: calc(var(--popover-gap) * -1);
  left: 100%;
}

.ui-kit-popover--right .ui-kit-popover__bridge {
  right: 100%;
  left: calc(var(--popover-gap) * -1);
}
</style>
