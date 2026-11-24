<script setup lang="ts">
// Trap: the root renders full-width — every caller sets its own width cap on non-mobile screens
// Docking fires on either axis — running out of width or height, no distinction between them. A docked window drops whatever height its caller set and its body stops scrolling; the `overlay-surface` sheet it sits in is then the only scroller, and the body collapses to its content instead.
import { computed, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { coverBindings } from '@/utils/cover'
import {
  WINDOW_HEADER_BORDER_CLASS,
  WINDOW_HEADER_DEPTH,
  WINDOW_HEADER_FILL_CLASS,
  windowCornerClass,
  type WindowHeaderBorder
} from './surface'
import UiButton from '@/components/ui-kit/button/index.vue'
import ScrollRegion from '@/components/layout-kit/scroll-region/index.vue'
import { provideColumn } from '@/layout-context'

type WindowPatternConfig = {
  palette?: PaletteName
  pattern?: DeckCoverPattern
  pattern_size?: string
  pattern_opacity?: string
}

export type AppWindowProps = {
  pattern_config?: WindowPatternConfig
  title?: string
  show_close_button?: boolean
  close_label?: string
  close_icon?: string
  header_border?: WindowHeaderBorder
  window_px?: string
  /** Makes the body itself the scrolling region, so content runs under the header and is cut at the window's bottom edge. Off by default; a window whose pages manage their own overflow leaves it off. */
  scroll_body?: boolean
  span_rail?: boolean
}

const {
  pattern_config,
  title,
  show_close_button = true,
  close_label,
  close_icon = 'close',
  header_border = 'wave',
  window_px,
  scroll_body = false,
  span_rail = false
} = defineProps<AppWindowProps>()

const { t } = useI18n()

const body_column = useTemplateRef<HTMLElement>('body-column')

provideColumn(body_column, 'window')

const slots = defineSlots<{
  sidebar?(): any
  rail?(): any
  header(): any
  'header-content'(): any
  default(): any
  footer?(): any
}>()

const emit = defineEmits<{
  (e: 'close'): void
}>()

const header_border_class = computed(() => WINDOW_HEADER_BORDER_CLASS[header_border])
const header_fill_class = computed(() => WINDOW_HEADER_FILL_CLASS[header_border])
const close_label_text = computed(() => close_label ?? t('app-window.close-label'))

/** Default header owns the close button; a custom `header` slot replaces the header entirely, so the caller owns its own close affordance there. */
const show_builtin_close = computed(() => show_close_button && !slots.header)

const header_bindings = computed(() =>
  coverBindings(
    {
      palette: pattern_config?.palette,
      pattern: pattern_config?.pattern
    },
    {
      border: false,
      patternOpacity: pattern_config?.pattern_opacity ?? '0.25',
      patternSize: pattern_config?.pattern_size
    }
  )
)

const showHeader = computed(() => Boolean(slots.header || slots['header-content'] || title))

const main_column_class = computed(() => (span_rail ? 'col-span-full' : 'col-start-1'))

const root_style = computed(() => ({
  ...(window_px ? { '--window-px': window_px } : {}),
  ...(scroll_body && showHeader.value
    ? { '--window-header-depth': WINDOW_HEADER_DEPTH[header_border] }
    : {})
}))

function hasSidebar() {
  return Boolean(slots.sidebar)
}

function railClaimed() {
  return Boolean(slots.rail) && !span_rail
}

function headerCornerClass() {
  return windowCornerClass({ top_left: !hasSidebar(), top_right: true })
}

function bodyCornerClass() {
  return windowCornerClass({
    top_left: !showHeader.value && !hasSidebar(),
    top_right: !showHeader.value && !railClaimed(),
    bottom_left: !slots.footer && !hasSidebar(),
    bottom_right: !slots.footer && !railClaimed()
  })
}

function footerCornerClass() {
  return windowCornerClass({ bottom_left: !hasSidebar(), bottom_right: !railClaimed() })
}

function railSurfaceCornerClass() {
  return windowCornerClass({ top_right: !showHeader.value, bottom_right: true })
}
</script>

<template>
  <div
    data-testid="app-window-root"
    class="pointer-events-auto relative w-full shrink-0 overlay-downgrade:mt-auto overlay-downgrade:h-auto! pointer-coarse:pt-px [--window-px:2rem] overlay-downgrade-flush:[--window-px:4.5rem]"
    :style="root_style"
  >
    <div
      data-testid="app-window-container"
      data-station="window"
      class="flex w-full h-full rounded-t-8 rounded-b-8 overlay-downgrade:rounded-b-none bevel-lg overlay-downgrade-flush:bevel-sheet overlay-downgrade-flush:bg-surface"
    >
      <slot name="sidebar"></slot>

      <div
        data-testid="app-window"
        class="relative grid w-full h-full grid-cols-[minmax(0,1fr)_auto] grid-rows-[auto_minmax(0,1fr)_auto] overlay-downgrade-flush:pb-[max(0px,calc(env(safe-area-inset-bottom)-var(--keyboard-height,0px)))]"
      >
        <div
          v-if="show_builtin_close"
          data-testid="app-window__close-slot"
          class="absolute top-0 p-4 left-0 z-40 overlay-downgrade-flush:top-[env(safe-area-inset-top)] overlay-downgrade-flush:flex overlay-downgrade-flush:h-[calc(var(--header-height)-env(safe-area-inset-top))] overlay-downgrade-flush:items-center overlay-downgrade-flush:py-0 dock-lane-app:overlay-downgrade-flush:right-[calc(var(--dock-box-end)+var(--frame-gutter))] dock-lane-app:overlay-downgrade-flush:left-auto dock-lane-app:overlay-downgrade-flush:w-(--dock-lane-width) dock-lane-app:overlay-downgrade-flush:justify-center dock-lane-app:overlay-downgrade-flush:p-0"
        >
          <ui-button
            :icon-left="close_icon"
            icon-only
            :inverted="showHeader"
            @press="emit('close')"
            play-on-tap
          >
            {{ close_label_text }}
          </ui-button>
        </div>

        <div
          v-if="showHeader"
          data-testid="app-window__header-slot"
          class="relative col-span-full row-start-1 grid grid-cols-subgrid"
        >
          <slot name="header">
            <div
              data-testid="app-window__header"
              :data-header-border="header_border"
              v-bind="header_bindings"
              :class="[
                'col-span-full grid grid-cols-subgrid pt-11.5 pb-14 bg-(--color-accent) text-(--color-on-accent) relative z-10 overlay-downgrade-flush:h-[calc(var(--header-height)+32px)] overlay-downgrade-flush:pt-[env(safe-area-inset-top)] overlay-downgrade-flush:pb-[32px]',
                header_border_class,
                headerCornerClass()
              ]"
            >
              <div
                data-testid="app-window__header-content"
                class="col-start-1 flex justify-center items-center gap-6 px-(--window-px) overlay-downgrade-flush:pl-(--content-start) overlay-downgrade-flush:pr-(--content-end)"
              >
                <slot name="header-content">
                  <h1 class="text-5xl">{{ title }}</h1>
                </slot>
              </div>
            </div>
          </slot>

          <div
            v-if="header_fill_class && !scroll_body"
            data-testid="app-window__header-fill"
            aria-hidden="true"
            :class="['absolute inset-0 z-20 pointer-events-none bg-surface', header_fill_class]"
          ></div>
        </div>

        <div
          v-if="slots.rail"
          data-testid="app-window__rail-surface"
          aria-hidden="true"
          class="col-start-2 row-[2/-1] bg-surface"
          :class="railSurfaceCornerClass()"
        ></div>

        <div
          ref="body-column"
          data-testid="app-window__body"
          data-column="window"
          :data-scroll-body="scroll_body || undefined"
          :data-window-edge="slots.footer ? undefined : 'bottom'"
          class="scroll-hidden relative row-start-2 min-h-0 bg-surface overlay-downgrade-flush:pl-(--content-start) overlay-downgrade-flush:pr-(--content-end)"
          :class="[main_column_class, bodyCornerClass()]"
        >
          <scroll-region
            v-if="scroll_body"
            gutter="inside"
            class="flex h-full flex-col [--scroll-track-inset-start:var(--window-header-depth,0px)]"
            scroller_class="pt-(--window-header-depth)"
          >
            <slot></slot>
          </scroll-region>

          <slot v-else></slot>
        </div>

        <div
          v-if="slots.footer"
          data-testid="app-window__footer"
          data-column="window"
          class="bg-surface relative z-20 row-start-3 overlay-downgrade-flush:pl-(--content-start) overlay-downgrade-flush:pr-(--content-end)"
          :class="[main_column_class, footerCornerClass()]"
        >
          <slot name="footer"></slot>
        </div>

        <div
          v-if="slots.rail"
          data-testid="app-window__rail"
          class="relative z-(--window-rail-z,30) col-start-2 row-span-full flex flex-col"
        >
          <slot name="rail"></slot>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* Sits above the header's shaped edge so a page can paint into the notch. The
   header, its fill, and any lowered overlay all order themselves against this
   number — keep them in the same stacking context, never give the header slot
   its own z-index. */
[data-testid='app-window__body'] {
  z-index: 20;
}

/* Stops the scroll track where the window's rounded bottom corner starts, which would clip its cap —
   32px being `rounded-b-8` written out. A window with a footer has no such edge and keeps the
   track's full height. */
[data-window-edge='bottom'] {
  --scroll-track-inset-end: 32px;
}

/* An attribute rather than a bound class — rewriting `class` around a scrolling box mid-gesture
   kills iOS momentum scroll. */
[data-scroll-body] {
  /* Drops under the header so scrolled content passes beneath the wave. */
  z-index: 0;

  /* Starts the scroll area behind the header's shaped edge, so content passes under the wave instead of clipping on a straight line. */
  margin-top: calc(var(--window-header-depth, 0px) * -1);
}
</style>
