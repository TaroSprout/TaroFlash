<script setup lang="ts">
import { computed } from 'vue'
import DialogCardClose from './dialog-card-close.vue'
import { useDialogCardViewport } from './dialog-card-viewport.ts'
import { useDialogCardLane } from './dialog-card-lane.ts'

type DialogCardHeaderProps = {
  title?: string
  floating?: boolean
  align?: 'center' | 'start'
}

const { title, floating = false, align = 'center' } = defineProps<DialogCardHeaderProps>()

const slots = defineSlots<{
  start?(): any
  center?(): any
  end?(): any
  /** Below the title row, full width — a page-specific strip like a progress bar. */
  after?(): any
}>()

const viewport = useDialogCardViewport()
const lane = useDialogCardLane()

const inset_class = computed(() => {
  if (viewport.value !== 'mobile') return 'px-(--dialog-px) pt-(--dialog-px)'
  if (align === 'start' || lane.active.value)
    return 'pt-[calc(env(safe-area-inset-top)+var(--dialog-px))]'

  return 'min-h-(--header-height) justify-center pt-[env(safe-area-inset-top)]'
})

const keys_class = computed(() =>
  lane.active.value
    ? 'absolute top-(--dock-box-top) left-[calc(100%-var(--dock-lane-width)+var(--dock-axis))] flex -translate-x-1/2 flex-col items-center gap-2.5 transition-[top,left] duration-(--dock-move)'
    : 'contents'
)

const header_class = computed(() => [
  floating ? 'absolute inset-x-0 top-0' : 'mb-4',
  inset_class.value
])
</script>

<template>
  <header
    data-testid="dialog-card-header"
    :data-floating="floating || undefined"
    class="full-width row-start-1 w-full shrink-0 flex flex-col gap-2"
    :class="header_class"
  >
    <div
      class="grid grid-cols-[1fr_auto_1fr] gap-2 [&>:not([data-dialog-lane-rail])]:col-start-2"
      :class="align === 'start' ? 'items-start' : 'items-center'"
    >
      <div data-testid="dialog-card-header__lane" data-dialog-lane-rail :class="keys_class">
        <div
          data-testid="dialog-card-header__start"
          class="col-start-1 row-start-1 justify-self-start"
        >
          <slot name="start">
            <dialog-card-close />
          </slot>
        </div>

        <div
          :ref="(el) => (lane.end_keys.value = el as HTMLElement | null)"
          data-testid="dialog-card-header__end"
          class="col-start-3 row-start-1 justify-self-end"
        >
          <slot name="end"></slot>
        </div>
      </div>

      <slot name="center">
        <h1
          data-testid="dialog-card-header__title"
          class="truncate text-center text-3xl font-bold text-(--dialog-title-ink,var(--color-ink))"
        >
          {{ title }}
        </h1>
      </slot>
    </div>

    <div
      v-if="slots.after"
      data-testid="dialog-card-header__after"
      class="relative mx-auto w-full max-w-(--content-grid-max-width)"
    >
      <slot name="after"></slot>
    </div>
  </header>
</template>
