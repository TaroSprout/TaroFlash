<script setup lang="ts">
import { computed, useAttrs } from 'vue'
import { useI18n } from 'vue-i18n'
import DialogCardHeader from './dialog-card-header.vue'
import { provideDialogCardViewport, type DialogCardViewport } from './dialog-card-viewport.ts'
import UiButton from '@/components/ui-kit/button.vue'
import OverlaySurface from '@/components/overlay/overlay-surface/index.vue'
import type { DialogPoint } from '@/components/overlay/overlay-surface/props'
import { useOverlayContext } from '@/composables/overlay/overlay-context'
import { useThemeStatusBarText } from '@/composables/ui/theme-status-bar-text'
import type { SfxOptions } from '@/sfx/roles'

export type DialogCardSize = 'sm' | 'md' | 'lg'

const SIZE_CLASSES: Record<DialogCardSize, string> = {
  sm: 'w-140 h-110',
  md: 'w-150 h-160',
  lg: 'w-160 h-170'
}

const SIZE_CONTENT_MAX_WIDTH: Record<DialogCardSize, string> = {
  sm: '25rem',
  md: '32.5rem',
  lg: '37rem'
}

const SIZE_CONTENT_BREAKOUT_MAX_WIDTH: Record<DialogCardSize, string> = {
  sm: '35rem',
  md: '37.5rem',
  lg: '40rem'
}

/** Anchors to the relative content grid; `row-start-1` puts the header's top on the grid's first row line, below the grid's `pt-safe-0`, rather than on its padding edge. */
const FLOAT_HEADER_CLASS = 'absolute inset-x-0 top-0 row-start-1 z-10'

export type DialogCardProps = {
  title?: string
  show_header?: boolean
  show_close_button?: boolean
  close_label?: string
  close_disabled?: boolean
  sfx?: SfxOptions
  size?: DialogCardSize
  full_bleed_at?: DialogPoint
  dialog_px?: string
  content_max_width?: string
  content_breakout_max_width?: string
  /** Pins the header out of flow at the top so the body fills the card's full height, and the header floats over it instead of pushing it down. */
  float_header?: boolean
  /** Dedicated prop rather than a `class` override, so a caller's value replaces the default outright instead of two conflicting bg-* utilities racing in the same Tailwind layer. */
  bg_class?: string
}

const {
  title,
  show_header = true,
  show_close_button = true,
  close_label,
  close_disabled = false,
  sfx = {},
  size = 'md',
  full_bleed_at,
  dialog_px,
  content_max_width,
  content_breakout_max_width,
  float_header = false,
  bg_class = 'bg-surface'
} = defineProps<DialogCardProps>()

const slots = defineSlots<{
  header(): any
  'header-start'(): any
  'header-end'(): any
  /** Below the header's title row, full width — a page-specific strip like a progress bar. */
  'header-after'?(): any
  default(props: { viewport: DialogCardViewport }): any
  /** Pinned bottom row, outside the body's flow — action bars that must stay put while the body scrolls. */
  toolbar?(): any
}>()

defineOptions({ inheritAttrs: false })

const { t } = useI18n()

const { dismiss } = useOverlayContext()

const attrs = useAttrs()

const resolved_full_bleed_at: DialogPoint = full_bleed_at ?? `dialog-${size}`
const viewport = provideDialogCardViewport(resolved_full_bleed_at)

// Full-screen on mobile, the card's surface sits behind the status bar instead of the nav bar's accent band.
useThemeStatusBarText(() => viewport.value === 'mobile')

/** Called from the template, not a `computed` — `slots.toolbar` isn't reactive. */
function gridRowsClass() {
  if (float_header) {
    return slots.toolbar ? 'grid-rows-[minmax(0,1fr)_auto]' : 'grid-rows-[minmax(0,1fr)]'
  }

  return slots.toolbar ? 'grid-rows-[auto_minmax(0,1fr)_auto]' : 'grid-rows-[auto_minmax(0,1fr)]'
}

/** With a toolbar, the toolbar row owns the bottom space and the body takes none. */
function bodyPaddingStyle() {
  return { '--dialog-body-pb': slots.toolbar ? '0px' : 'var(--dialog-px)' }
}

const card_style = computed(() => ({
  ...(dialog_px && { '--dialog-px': dialog_px })
}))

/**
 * `--content-grid-padding` is set directly rather than via a Tailwind
 * arbitrary-value class. Bound on the `content-grid` element itself, whose
 * utility resets these variables on that element. On mobile the safe-area and
 * keyboard padding sit on this element too, inside the clipping root, never on
 * it. `[row-gap:inherit]` takes the root's `gap-y-*`, so a caller's `gap-0!`
 * still reaches the grid.
 */
const content_grid_style = computed(() => ({
  '--content-grid-padding': viewport.value === 'mobile' ? '0px' : 'var(--dialog-px)',
  '--content-grid-max-width': content_max_width ?? SIZE_CONTENT_MAX_WIDTH[size],
  '--content-grid-breakout-max-width':
    content_breakout_max_width ?? SIZE_CONTENT_BREAKOUT_MAX_WIDTH[size]
}))

const surface_attrs = computed(() => {
  const { class: _class, style: _style, ...rest } = attrs
  return rest
})

defineExpose({ viewport })
</script>

<template>
  <overlay-surface
    mode="dialog"
    :sheet_at="resolved_full_bleed_at"
    full_bleed
    v-bind="surface_attrs"
  >
    <div
      data-testid="dialog-card"
      data-station="window"
      class="pointer-events-auto relative gap-y-4 overflow-hidden [--dialog-px:1.5rem] sm:[--dialog-px:2rem]"
      :class="[
        SIZE_CLASSES[size],
        bg_class,
        viewport === 'mobile' ? 'h-full! w-full! rounded-none!' : 'rounded-8 bevel-lg',
        attrs.class
      ]"
      :style="[card_style, bodyPaddingStyle(), attrs.style]"
    >
      <div
        data-testid="dialog-card__content"
        class="content-grid relative h-full w-full [row-gap:inherit]"
        :class="[
          gridRowsClass(),
          viewport === 'mobile'
            ? 'pl-(--content-start) pr-(--content-end) pb-[max(0px,calc(env(safe-area-inset-bottom)-var(--keyboard-height,0px)))]'
            : ''
        ]"
        :style="content_grid_style"
      >
        <slot name="header">
          <dialog-card-header
            v-if="show_header && (title || show_close_button || slots['header-start'])"
            :title="title"
            :padded="viewport !== 'mobile'"
            class="full-width"
            :class="[
              float_header ? FLOAT_HEADER_CLASS : '',
              viewport === 'mobile'
                ? 'h-(--header-height) justify-center pt-[env(safe-area-inset-top)]'
                : ''
            ]"
          >
            <template #start>
              <slot name="header-start">
                <div
                  v-if="show_close_button"
                  data-testid="dialog-card__close-rail"
                  class="dock-lane-app:overlay-downgrade:fixed dock-lane-app:overlay-downgrade:top-[env(safe-area-inset-top)] dock-lane-app:overlay-downgrade:right-[env(safe-area-inset-right)] dock-lane-app:overlay-downgrade:flex dock-lane-app:overlay-downgrade:h-[calc(var(--header-height)-env(safe-area-inset-top))] dock-lane-app:overlay-downgrade:w-(--dock-lane-width) dock-lane-app:overlay-downgrade:items-center dock-lane-app:overlay-downgrade:justify-center"
                >
                  <ui-button
                    neutral
                    data-testid="dialog-card__close"
                    icon-left="close"
                    icon-only
                    rounded-full
                    :sfx="{ press: sfx.close ?? 'dialog.close' }"
                    :disabled="close_disabled"
                    @press="dismiss()"
                  >
                    {{ close_label ?? t('dialog-card.close-label') }}
                  </ui-button>
                </div>
              </slot>
            </template>

            <template v-if="slots['header-end']" #end>
              <slot name="header-end"></slot>
            </template>

            <template v-if="slots['header-after']" #after>
              <slot name="header-after"></slot>
            </template>
          </dialog-card-header>
        </slot>

        <slot :viewport="viewport"></slot>

        <div v-if="slots.toolbar" data-testid="dialog-card__toolbar" class="pb-(--dialog-px)">
          <slot name="toolbar"></slot>
        </div>
      </div>
    </div>
  </overlay-surface>
</template>
