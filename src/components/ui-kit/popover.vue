<script setup lang="ts">
import { computed, useTemplateRef, watchEffect } from 'vue'
import { useAnchoredFrame } from '@/overlay/placement/anchored'

type PopoverProps = {
  transition_duration?: number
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
}

const {
  transition_duration = 100,
  shadow = false,
  station,
  use_arrow = true,
  arrow_size = 10,
  arrow_shape = 'triangle',
  pop = true
} = defineProps<PopoverProps>()

const frame = useAnchoredFrame()
const arrowRef = useTemplateRef<HTMLElement>('arrowRef')

const side = computed(() => frame?.side.value ?? 'top')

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

const staticSideMap = { top: 'bottom', right: 'left', bottom: 'top', left: 'right' } as const

const arrowStyle = computed(() => {
  const { x, y } = frame?.arrow_at.value ?? {}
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

function syncLook() {
  if (!frame) return

  frame.look.arrow_el.value = use_arrow ? arrowRef.value : null
  frame.look.arrow_reach.value = use_arrow ? arrow_reach.value : 0
  frame.look.arrow_size.value = arrow_size
  frame.look.pop.value = pop
  frame.look.fade_ms.value = transition_duration
}

watchEffect(syncLook, { flush: 'sync' })
</script>

<template>
  <div
    data-testid="ui-kit-popover"
    :data-palette="frame?.palette.value"
    :data-station="station"
    class="ui-kit-popover"
    :class="[
      `ui-kit-popover--${side}`,
      {
        'ui-kit-popover--shadow': shadow === true,
        'bevel-drop-sm': shadow === 'bevel-sm'
      }
    ]"
  >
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
</template>

<style>
.ui-kit-popover {
  position: relative;
  border-radius: var(--radius-7);
  pointer-events: auto;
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
</style>
