<script setup lang="ts">
import { useTemplateRef } from 'vue'
import Frame from './frame.vue'
import ScrollRegion from '@/components/layout-kit/scroll-region/index.vue'

const content_area = useTemplateRef<HTMLElement>('content-area')

function focusContent() {
  content_area.value?.focus({ preventScroll: true })
}

defineExpose({ focusContent })
</script>

<template>
  <frame data-testid="app-frame" class="flex flex-col min-h-dvh w-full shrink-0 [--page-pt:1.5rem]">
    <div data-testid="app-frame__header" class="sticky top-0 z-50 w-full transform-[translateZ(0)]">
      <slot name="header" />
    </div>

    <main
      ref="content-area"
      tabindex="-1"
      data-testid="app-frame__content"
      class="app-frame__content relative overflow-clip outline-none w-[calc(100%-var(--dock-lane-width))] max-w-(--content-max) pb-(--dock-clearance)"
    >
      <slot />
    </main>

    <scroll-region
      data-testid="page-scroll-region"
      class="fixed top-(--header-height) bottom-10 z-30 right-[calc(var(--content-end)-var(--content-padding)/2)]"
      target="html"
      gutter="inside"
    />

    <div
      data-testid="app-frame__dock"
      class="pointer-events-none fixed top-(--header-height) right-0 bottom-0 z-60 w-(--dock-lane-width)"
    >
      <slot name="dock" />
    </div>
  </frame>
</template>

<style scoped>
[data-layout-mode='desktop'] > .app-frame__content {
  margin-inline: auto;
}
</style>
