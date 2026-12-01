<script setup lang="ts">
import LayoutFrame from './frame.vue'
import { OVERLAY_LAYERS, type OverlayLayer } from './overlay-layers'

const LAYER_CLASSES: Record<OverlayLayer, string> = {
  stack: '@container/stack',
  toasts:
    '@container/toasts flex flex-col items-center gap-2 pt-safe-4 pl-[max(--spacing(4),env(safe-area-inset-left))] pr-[max(--spacing(4),var(--dock-lane-clear),var(--dock-box-end))] dock-lane-app:pr-[calc(max(calc(--spacing(4)+var(--dock-lane-width)),var(--dock-lane-clear))+var(--frame-gutter))] dock-lane-os:pr-[calc(max(--spacing(4),env(safe-area-inset-right))+var(--dock-lane-width))] pb-[calc(--spacing(4)+max(env(safe-area-inset-bottom),var(--dock-clearance)))] side-dock:items-end side-dock:pt-(--header-height)'
}
</script>

<template>
  <layout-frame
    covers_app_dock
    data-testid="overlay-frame"
    class="pointer-events-none fixed inset-0 z-100"
  >
    <div
      v-for="layer in OVERLAY_LAYERS"
      :key="layer"
      :data-overlay-layer="layer"
      :data-testid="`overlay-frame__layer-${layer}`"
      class="pointer-events-none touch-none absolute inset-0 isolate"
      :class="LAYER_CLASSES[layer]"
    ></div>
  </layout-frame>
</template>
