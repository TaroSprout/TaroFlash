<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import UiScrollBar from '@/components/ui-kit/scroll-bar.vue'
import { useMatchMedia } from '@/platform/media-query'
import { scrollHandleEnter } from '@/utils/animations/scroll-handle'
import { useScrollMetrics, type ScrollTarget } from './use-scroll-metrics'

/** A scrolling area that draws its own handle beside itself. The host positions this root — the handle anchors to it. */

type ScrollRegionProps = {
  /** An outside element that scrolls in this one's place — an element, a selector, or `html` for the page. */
  target?: ScrollTarget
  /** `outside` hangs the handle in a gutter beyond the region's edge; `inside` reserves that gutter within it. */
  gutter?: 'outside' | 'inside' | 'none'
  reveal?: 'always' | 'scroll'
  /** Classes for the scrolling box itself — anything that has to sit inside the clipped area. */
  scroller_class?: string
}

const {
  target,
  gutter = 'outside',
  reveal = 'always',
  scroller_class = ''
} = defineProps<ScrollRegionProps>()

const reduced_motion = useMatchMedia('reduced-motion')

const scroller_el = useTemplateRef<HTMLElement>('scroller')

const scroll_target = computed<ScrollTarget>(() => target ?? scroller_el.value)

const { overflowing, progress, visible_fraction, scrolling, scrollToProgress } =
  useScrollMetrics(scroll_target)

function onHandleEnter(el: Element, done: () => void) {
  if (reduced_motion.value) return done()

  scrollHandleEnter(el, done, { fade: reveal === 'always' })
}
</script>

<template>
  <div
    data-testid="scroll-region"
    class="scroll-region"
    :data-gutter="gutter"
    :data-scroll="target ? 'external' : 'self'"
    :data-reveal="reveal"
    :data-scrolling="scrolling"
  >
    <div
      ref="scroller"
      data-testid="scroll-region__scroller"
      class="scroll-region__scroller scroll-hidden flex min-h-0 flex-1 flex-col"
      :class="scroller_class"
    >
      <slot></slot>
    </div>

    <div
      v-if="reveal === 'scroll' && overflowing"
      data-testid="scroll-region__reveal-strip"
      class="scroll-region__reveal-strip side-dock:pointer-fine:block hidden overlay-downgrade:hidden!"
    />

    <transition :css="false" @enter="onHandleEnter">
      <ui-scroll-bar
        v-if="overflowing"
        data-testid="scroll-region__handle"
        class="scroll-region__handle pointer-fine:in-data-[placement-base=center]:block overlay-downgrade:hidden!"
        :progress="progress"
        :visible_fraction="visible_fraction"
        @drag="scrollToProgress"
        @jump="scrollToProgress"
      />
    </transition>
  </div>
</template>

<style scoped>
/* Every distance below starts from the gutter, which stays 0 where no handle is
   drawn — the bar hides on a coarse pointer, and a band no one can grab is dead
   space. */
.scroll-region {
  --scroll-gutter: 0px;

  /* How far in from this box's end edge content stops; a consumer moves it with `--scroll-content-inset`. */
  --scroll-content-end: var(--scroll-content-inset, var(--scroll-gutter));

  /* Never wider than the space the consumer allotted, so its content column is never pushed further in. */
  --scroll-handle-band: min(var(--scroll-gutter), var(--scroll-content-end));

  /* End padding a consumer applies instead of the inset it asked for — the band takes the rest. */
  --scroll-content-pad-end: calc(var(--scroll-content-end) - var(--scroll-handle-band));

  /* Clear air between handle and content, tuned here for every region at once. */
  --scroll-handle-gap: 0.5rem;

  /* Only ever eats padding the consumer has going spare, so the handle can't be pushed off the edge. */
  --scroll-handle-inset-end: max(
    0px,
    calc(var(--scroll-content-pad-end) - var(--scroll-handle-gap))
  );
}

/* Switch on the same layout modes and fine pointer as `ui-kit/scroll-bar.vue`'s `block` variants, so
   the gutter is never reserved without a bar in it, or a bar shown without a gutter. */
@media (pointer: fine) {
  :where([data-layout-mode='side-dock']) .scroll-region {
    --scroll-gutter: 2rem;
  }
}

@media (pointer: fine) {
  [data-placement-base='center'] .scroll-region {
    --scroll-gutter: calc(2rem * (1 - var(--overlay-downgraded, 0)));
  }
}

/* The handle is placed against this box; a region pointed at an outside scroller is positioned by
   its host instead. */
.scroll-region[data-scroll='self'] {
  position: relative;
}

/* A host stops this box scrolling by setting `--scroll-overflow: visible` above the region, never a
   class — this rule out-specifies a utility, and rewriting a scrolling box's class mid-gesture
   kills iOS momentum scroll. */
.scroll-region[data-scroll='self'] > .scroll-region__scroller {
  overflow-y: var(--scroll-overflow, auto);
}

/* Pads the scrolling box, never the region — the handle is placed against the region's padding box,
   so padding there would shift it a second time. */
.scroll-region[data-scroll='self'][data-gutter='inside'] > .scroll-region__scroller {
  padding-inline-end: var(--scroll-handle-band);
}

.scroll-region > .scroll-region__handle {
  position: absolute;
  top: var(--scroll-track-inset-start, 0px);
  right: 0;
  bottom: var(--scroll-track-inset-end, 0px);
}

.scroll-region[data-gutter='outside'] > .scroll-region__handle {
  right: calc(-1 * var(--scroll-gutter));
}

/* Centres the bar on the band just outside where content ends, so it reads as belonging to the rows
   rather than to the box they scroll in. */
.scroll-region[data-scroll='self'][data-gutter='inside'] > .scroll-region__handle {
  right: calc(var(--scroll-handle-inset-end) + var(--scroll-handle-band) / 2);
  transform: translateX(50%);
}

.scroll-region > .scroll-region__reveal-strip {
  position: absolute;
  top: var(--scroll-track-inset-start, 0px);
  right: calc(-1 * var(--scroll-reveal-reach, 0px));
  bottom: var(--scroll-track-inset-end, 0px);
  width: var(--scroll-reveal-width, 1rem);
}

.scroll-region[data-reveal='scroll'] > .scroll-region__handle {
  --thumb-overhang: 1px;

  background-color: transparent;

  transition:
    var(--transition),
    opacity 0.2s ease-out;
}

.scroll-region[data-reveal='scroll'] > .scroll-region__handle::before,
.scroll-region[data-reveal='scroll'] > .scroll-region__handle::after {
  display: none;
}

.scroll-region[data-gutter='outside'] > .scroll-region__reveal-strip {
  right: calc(-1 * var(--scroll-gutter));
  width: calc(1rem + var(--scroll-gutter));
}

.scroll-region[data-reveal='scroll']:not(
    [data-scrolling='true'],
    :hover,
    :has([data-active='true'])
  )
  > .scroll-region__handle {
  opacity: 0;
  pointer-events: none;
}

@media (prefers-reduced-motion: reduce) {
  .scroll-region[data-reveal='scroll'] > .scroll-region__handle {
    transition: var(--transition);
  }
}
</style>
