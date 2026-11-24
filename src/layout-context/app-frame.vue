<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef } from 'vue'
import Frame from './frame.vue'
import { setContentFocusTarget } from './content-focus'
import { provideColumn } from './column-width'

defineExpose({ focusContent })

const content_area = useTemplateRef<HTMLElement>('content-area')
const content_column = useTemplateRef<HTMLElement>('content-column')

provideColumn(content_column, 'content')

onMounted(() => setContentFocusTarget(focusContent))

onBeforeUnmount(() => setContentFocusTarget(null))

function focusContent() {
  content_area.value?.focus({ preventScroll: true })
}
</script>

<template>
  <frame
    data-testid="app-frame"
    class="flex flex-col min-h-dvh w-full shrink-0 [--page-pt:--spacing(5.25)]"
  >
    <div data-testid="app-frame__header" class="sticky top-0 z-50 w-full transform-[translateZ(0)]">
      <slot name="header" />
    </div>

    <main
      ref="content-area"
      tabindex="-1"
      data-testid="app-frame__content"
      class="relative overflow-clip outline-none w-full"
    >
      <div
        data-testid="app-frame__column"
        ref="content-column"
        data-column="content"
        class="pl-(--content-start) pr-(--content-end) pb-(--dock-clearance)"
      >
        <slot />
      </div>
    </main>

    <div data-testid="app-frame__dock" class="pointer-events-none fixed inset-0 z-60">
      <slot name="dock" />
    </div>

    <div
      data-testid="app-frame__page-scroll"
      class="fixed top-[calc(var(--header-height)+var(--page-pt))] bottom-10 z-55 side-dock:z-65 [--scroll-reveal-reach:max(--spacing(2.5),env(safe-area-inset-right))] [--scroll-reveal-width:--spacing(7)] right-[calc(var(--scroll-reveal-reach)+var(--frame-gutter))]"
    >
      <slot name="page-scroll" />
    </div>
  </frame>
</template>
